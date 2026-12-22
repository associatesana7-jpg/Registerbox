import {View} from 'react-native';
export const id='00000000-0000-0000-0000-000000000004';
export const store={};
export async function api(values){
 const r=await fetch('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(values)});
 if(!r.ok)throw Error('Check the coordinator assignment and refresh.');
 return r.json();
}
export const useApp=()=>({session:{user:{id:'demo'}},business:{id:'sample',legal_name:'Demo business'}});
export const useBusinessRecords=()=>({data:{applications:[{id,application_number:'DEMO-GST',services:{name:'GST registration'},status:store.status,created_at:new Date().toISOString()}],documents:[],actions:[],drafts:[]},refresh:()=>location.reload()});
export const supabase={rpc:(_,values)=>api({op:'customer',...values})};
export const controlCenterRequest=(_,values)=>api({op:'reply',...values});
export const LinearGradient=({children,style})=><View style={[style,{backgroundColor:'#245cdc'}]}>{children}</View>;
export const openURL=()=>{alert('External messages are disabled in this review.');return Promise.resolve()};
export const router={push:path=>{if(path.pathname==='/application-details')location.assign('/application')}};
export const useLocalSearchParams=()=>({id});
export const Link=({children,href,className})=><a className={className} href={href?.pathname==='/application-details'?'/application':'/'}>{children}</a>;
export const AppIcon=()=>null, BusinessProfilePicker=AppIcon, ErrorBanner=AppIcon, applicationCategories={};
export const ApplicationPaymentCard=()=> <p>{store.paid?'Test payment confirmed':'Awaiting simulated capture'}</p>;
export const AdminFilingWorkspace=AppIcon, AdminPayments=AppIcon, AdminClientRegister=AppIcon,AdminWebsiteLeads=AppIcon,useAuthCaptcha=AppIcon,createControlCenterDocumentLink=AppIcon,loadControlCenterDirectory=AppIcon,sendControlCenterOtp=AppIcon,signOutControlCenter=AppIcon,verifyControlCenterOtp=AppIcon;
