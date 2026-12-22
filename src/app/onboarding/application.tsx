import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { applicationCategories,applicationFlowFor,validateQuestion } from '@/data/application-categories';
import { Button, ErrorBanner, PageHeader, Screen } from '@/components/registerbox-ui';
import { ApplicationCard as Card, ApplicationField as Field, ApplicationSelect as GstSelect, ApplicationReviewItem } from '@/components/application-controls';
import { ApplicationLayout } from '@/components/application-layout';
import { ApplicationAddress } from '@/components/application-address';
import { validateAddress } from '@/data/india-address';
import { ApplicationChoices, ApplicationFooter } from '@/components/application-form-ui';
import { applicationInputProps } from '@/lib/application-form-presentation';
import { applicationResumeStep } from '@/lib/application-resume';
import { applicationPaymentPath, isApplicationId } from '@/lib/application-checkout';
import { useApp } from '@/hooks/use-app';
import { supabase } from '@/lib/supabase';
import { chooseAndUploadDocument } from '@/lib/registerbox-api';
import { palette } from '@/constants/design';
import type { Json } from '@/types/database';

type Answers=Record<string,string>;
const object=(value:unknown):Record<string,Json|undefined>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,Json|undefined>:{};
export default function ApplicationScreen(){
  const {category:requested,resume}=useLocalSearchParams<{category?:string;resume?:string}>();
  const category=requested&&applicationCategories[requested]?requested:'new';
  const {session,loadingSession}=useApp();
  if(loadingSession)return <Screen><Text>Loading your account…</Text></Screen>;
  if(requested&&!applicationCategories[requested])return <Screen><PageHeader title="Choose a supported service" subtitle="That application type is not available. Choose the service you need instead."/><Button title="Choose a service" onPress={()=>router.replace('/onboarding/intent')}/></Screen>;
  if(!session)return <Redirect href={{pathname:'/auth',params:{next:`/onboarding/application?category=${category}`}}}/>;
  if(category==='gst')return <Redirect href="/gst"/>;
  return <CategoryApplication key={category+session.user.id} category={category} userId={session.user.id} resume={resume==='1'}/>;
}
function CategoryApplication({category,userId,resume}:{category:string;userId:string;resume:boolean}){
  const config=applicationCategories[category];
  const {business,selectBusiness}=useApp();
  const reuse=category==='existing';
  const [businessId,setBusinessId]=useState(reuse?business.id:undefined),[name,setName]=useState(reuse?(business.tradeName||business.legalName||''):'');
  const idRef=useRef(reuse?business.id:undefined);
  const initialId=useRef(business.id);
  const submissionLock=useRef(false);
  const [applicationId,setApplicationId]=useState('');
  const [answers,setAnswers]=useState<Answers>({}),[step,setStep]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(!!business.id),[error,setError]=useState(''),[saved,setSaved]=useState(false),[applicationReference,setApplicationReference]=useState('');
  const [documents,setDocuments]=useState<{id:string;type:string;original_filename:string|null}[]>([]);
  useEffect(()=>{let active=true;const id=initialId.current;if(!id)return;Promise.all([supabase.from('business_profiles').select('questionnaire,legal_name').eq('id',id).single(),supabase.from('documents').select('id,type,original_filename').eq('business_id',id).is('deleted_at',null)]).then(([profile,docs])=>{if(!active)return;if(profile.error)throw profile.error;if(docs.error)throw docs.error;const stored=object(object(profile.data.questionnaire).application_drafts);const entry=object(stored[category]);if(entry.application_id||entry.status==='submitted_to_registerbox')return;if(!entry.answers&&category!=='existing')return;const savedAnswers=Object.fromEntries(Object.entries(object(entry.answers)).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));idRef.current=id;setBusinessId(id);setName(profile.data.legal_name||'');setAnswers(savedAnswers);setDocuments(docs.data||[]);if(resume)setStep(applicationResumeStep(category,savedAnswers,profile.data.legal_name||''));}).catch(cause=>{if(active)setError(cause.message||'Could not load saved application.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[category,resume]);
  const {questions,documents:checklist,documentStep,reviewStep,hasDocumentStep}=applicationFlowFor(category,answers);
  const isUdyam=category==='udyam';
  const question=step>0&&step<documentStep?questions[step-1]:null;
  async function saveDraft(){
    let id=idRef.current;
    if(!id){if(!name.trim())throw new Error('Enter the business name.');const {data,error:insertError}=await supabase.from('business_profiles').insert({user_id:userId,created_by:userId,legal_name:name.trim(),trade_name:name.trim(),status:'draft'}).select('id').single();if(insertError)throw insertError;id=data.id;idRef.current=id;}
    const {data,error:readError}=await supabase.from('business_profiles').select('questionnaire,updated_at').eq('id',id).single();if(readError)throw readError;
    const current=object(data.questionnaire);const next={...current,application_drafts:{...object(current.application_drafts),[category]:{answers,updated_at:new Date().toISOString(),status:'draft'}}};
    const {data:written,error:writeError}=await supabase.from('business_profiles').update({questionnaire:next}).eq('id',id).eq('updated_at',data.updated_at).select('id').maybeSingle();
    if(writeError)throw writeError;if(!written)throw new Error('This business was updated elsewhere. Reload it before saving again.');
    if(answers.address_confirmed==='Yes'&&!validateAddress(answers,category)){
      const {data:address,error:lookupError}=await supabase.from('business_addresses').select('id,verified').eq('business_id',id).eq('type','principal').limit(1).maybeSingle();if(lookupError)throw lookupError;
      // A postal suggestion/user edit must never overwrite a government-verified profile address.
      if(!address?.verified){const values={address_line_1:answers.address_line_1,address_line_2:answers.address_line_2||null,state:answers.state,district:answers.district,city:answers.city,pincode:answers.pincode,verified:false};const result=address?await supabase.from('business_addresses').update(values).eq('id',address.id):await supabase.from('business_addresses').insert({...values,business_id:id,type:'principal'});if(result.error)throw new Error('Answers saved, but the reusable address could not be saved. Retry before continuing.');}
    }
    setBusinessId(id);if(id!==business.id)await selectBusiness(id);return id;
  }
  async function next(){setBusy(true);setError('');try{if(question){const message=question.kind==='address'?validateAddress(answers,category):validateQuestion(question,answers);if(message)throw new Error(message);}if(step===reviewStep){for(let i=0;i<questions.length;i++){const q=questions[i],message=q.kind==='address'?validateAddress(answers,category):validateQuestion(q,answers);if(message){setStep(i+1);throw new Error(message);}}}await saveDraft();if(step===reviewStep)setSaved(true);else setStep(step+1);}catch(cause){setError(cause instanceof Error?cause.message:'Could not save your answers.');}finally{setBusy(false);}}
  async function submit(){if(submissionLock.current||saved)return;submissionLock.current=true;setBusy(true);setError('');try{for(let i=0;i<questions.length;i++){const q=questions[i],message=q.kind==='address'?validateAddress(answers,category):validateQuestion(q,answers);if(message){setStep(i+1);throw new Error(message);}}const id=await saveDraft();const {data,error:submitError}=await supabase.rpc('submit_application_draft',{p_business:id,p_category:category});if(submitError)throw submitError;const result=object(data);const submittedId=typeof result.applicationId==='string'?result.applicationId:'';setApplicationId(submittedId);setApplicationReference(typeof result.reference==='string'?result.reference:'');setSaved(true);if(!isUdyam&&Platform.OS==='web'&&isApplicationId(submittedId))router.replace(applicationPaymentPath(submittedId) as import('expo-router').Href);}catch(cause){submissionLock.current=false;setError(cause instanceof Error?cause.message:'Could not send this application to RegisterBox.');}finally{setBusy(false);}}
  async function upload(type:string){setBusy(true);setError('');try{const id=await saveDraft();const doc=await chooseAndUploadDocument(id,type);if(doc)setDocuments(current=>[...current,{...doc,type}]);}catch(cause){setError(cause instanceof Error?cause.message:'Upload failed.');}finally{setBusy(false);}}
  const body={fontSize:14,lineHeight:22,color:palette.muted};
  return <ApplicationLayout title={config.title} step={step} documentStep={documentStep} reviewStep={reviewStep} hasDocuments={hasDocumentStep} optionalDocuments={isUdyam} saved={saved} onBack={()=>{if(busy)return;if(step>0)setStep(step-1);else router.back();}} footer={<View style={{gap:10}}><ErrorBanner message={error}/><ApplicationFooter title={saved?(!isUdyam&&Platform.OS==='web'&&applicationId?'Review payment & next step':'View my applications'):step===0?'Start application':step===reviewStep?'Send to RegisterBox':step===documentStep?'Review application':'Save & continue'} busy={busy} disabled={loading} review={step===reviewStep} saved={saved} onBack={!saved&&step>0?()=>setStep(step-1):undefined} onContinue={()=>saved?router.replace(!isUdyam&&Platform.OS==='web'&&applicationId?applicationPaymentPath(applicationId) as import('expo-router').Href:'/(tabs)/compliance'):step===reviewStep?void submit():void next()}/></View>}>
    <View style={{gap:20}}>
    {loading?<Text style={body}>Loading saved details…</Text>:saved?<Card>
      <Text style={{fontSize:25,lineHeight:32,color:palette.green,fontWeight:'600'}}>You’re in good hands.</Text><Text style={{fontSize:17,fontWeight:'600',color:palette.ink}}>Application sent to RegisterBox</Text><Text style={body}>{isUdyam?'Udyam preparation is free. No payment is needed. Our team will review your enterprise details. Track your case from My applications.':'Your filing team can now review your details and documents. Track the case from My applications.'}</Text>{applicationReference?<Text selectable style={{fontSize:14,color:palette.ink,fontWeight:'600'}}>Reference: {applicationReference}</Text>:null}<Text style={body}>{isUdyam?'You will complete the official verification and declarations yourself. Our team will guide you through the information to check.':`${checklist.filter(d=>!d.optional&&!documents.some(item=>item.type===d.type)).length} checklist items still need uploads. Nothing has been submitted to a government portal yet; our team will contact you before any OTP, signature, payment or final filing step.`}</Text><Button title="Open my document vault" variant="secondary" onPress={()=>router.push('/(tabs)/documents')}/>
    </Card>:step===0?<Card>
      <Text accessibilityRole="header" style={{fontSize:22,lineHeight:29,color:palette.ink,fontWeight:'800'}}>Which business is this for?</Text><Field label="Business name" placeholder="Enter your business name" autoCapitalize="words" value={name} editable={!businessId&&!busy} onChangeText={value=>{setName(value);setError('');}}/>
      {isUdyam?<Text style={body}>{config.notice}</Text>:null}
      {!businessId?<Text style={body}>This application starts a separate business profile. It will not change your existing GST business.</Text>:null}
      {businessId?<><Text style={body}>We’ll use the selected business and its saved documents.</Text><Button title="Start a new business profile" variant="secondary" onPress={()=>{idRef.current=undefined;setBusinessId(undefined);setName('');setAnswers({});setDocuments([]);}}/></>:null}
    </Card>:question?<Card>
      <Text accessibilityRole="header" style={{fontSize:22,lineHeight:29,color:palette.ink,fontWeight:'800'}}>{question.label}</Text>
      {question.help?<Text style={body}>{question.help}</Text>:null}
      {question.kind==='address'?<ApplicationAddress value={answers} disabled={busy} onChange={value=>{setAnswers(value);setError('');}}/>:question.options?(question.options.length<=6?<ApplicationChoices label={question.label} options={question.options} value={answers[question.key]||''} disabled={busy} onChange={value=>{setAnswers(current=>({...current,[question.key]:value}));setError('');}}/>:<GstSelect label="Choose an option" value={answers[question.key]||''} options={question.options.map(option=>({value:option,label:option}))} disabled={busy} onChange={value=>{setAnswers(current=>({...current,[question.key]:value}));setError('');}}/>):<Field {...applicationInputProps(question)} accessibilityLabel={question.label} placeholder={question.numeric?'Enter a number':'Type your answer'} editable={!busy} style={applicationInputProps(question).multiline?{minHeight:112}:undefined} value={answers[question.key]||''} onChangeText={value=>{setAnswers(current=>({...current,[question.key]:value}));setError('');}}/>}
    </Card>:hasDocumentStep&&step===documentStep?<>
      <View style={{gap:8}}><Text accessibilityRole="header" style={{fontSize:22,lineHeight:29,color:palette.ink,fontWeight:'800'}}>{isUdyam?'Optional supporting records':'Your document checklist'}</Text><Text style={body}>{isUdyam?'An existing Udyam or GST certificate can help the team check the records you already have. You can continue without uploading it.':`${checklist.filter(doc=>documents.some(item=>item.type===doc.type)).length} of ${checklist.length} checklist items have an upload. You can return with missing documents.`}</Text></View>
      {checklist.map(doc=>{const uploaded=documents.filter(item=>item.type===doc.type);return <Card key={doc.type} variant="document"><Text style={{fontWeight:'800',fontSize:16,lineHeight:23,color:palette.ink}}>{doc.label}{doc.optional?' · optional':''}</Text><Text style={{fontSize:12,color:uploaded.length?palette.green:palette.muted}}>{uploaded.length?'✓ Uploaded':doc.optional?'Add if available':'Not uploaded yet'}</Text>{uploaded.map(item=><Text key={item.id} selectable numberOfLines={2} accessibilityLabel={item.original_filename||'Saved document'} style={body}>{item.original_filename||'Saved document'}</Text>)}<Button title={uploaded.length?'Upload another':'Choose a document'} variant="secondary" disabled={busy} onPress={()=>void upload(doc.type)}/></Card>;})}
    </>:<Card variant="review">
      <Text accessibilityRole="header" style={{fontWeight:'800',fontSize:18,color:palette.ink}}>Review your application</Text><Text style={body}>{name}</Text>
      {questions.map((item,index)=><ApplicationReviewItem key={item.key}><Text style={{...body,fontWeight:'700'}}>{item.label}</Text><Text style={body}>{item.kind==='address'?[answers.address_line_1,answers.address_line_2,answers.city,answers.district,answers.state,answers.pincode].filter(Boolean).join(', '):answers[item.key]||'Not answered'}</Text><Button title="Edit answer" variant="ghost" disabled={busy} onPress={()=>setStep(index+1)}/></ApplicationReviewItem>)}
      {checklist.map(doc=><Text key={doc.type} style={body}>{documents.some(item=>item.type===doc.type)?'✓':'○'} {doc.label}{doc.optional?' · optional':''}</Text>)}
      {config.notice?<Text style={body}>{config.notice}</Text>:null}{config.source?<Text selectable style={body}>Official reference: {config.source}</Text>:null}
    </Card>}
    </View>
  </ApplicationLayout>;
}
