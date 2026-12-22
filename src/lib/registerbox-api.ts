import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import type { ComplianceItem } from '@/data/demo';
import { supabase } from '@/lib/supabase';
import { requirePrivacyPurpose } from '@/lib/privacy-center';
import { adaptiveAuthRequest, rememberAuthenticatedDevice, type AuthCaptchaVerifier } from '@/lib/auth-gateway';

export function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  return email;
}

export async function sendEmailOtp(email: string, verifyCaptcha?: AuthCaptchaVerifier) {
  const normalized = normalizeEmail(email);
  if (await adaptiveAuthRequest('customer_email', normalized, verifyCaptcha)) return;
  const { error } = await supabase.auth.signInWithOtp({
    email: normalized,
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyEmailOtp(email: string, token: string) {
  if (!/^\d{6}$/.test(token)) throw new Error('Enter the 6-digit code sent to your email.');
  const normalizedEmail = normalizeEmail(email);
  const { data, error } = await supabase.auth.verifyOtp({ email: normalizedEmail, token, type: 'email' });
  if (error) throw error;
  if (!data.user) throw new Error('We could not verify this code. Please request a new one.');
  const { error: profileError } = await supabase.from('profiles').upsert({ id: data.user.id, email: normalizedEmail });
  if (profileError) throw profileError;
  if (data.session) await rememberAuthenticatedDevice(data.session.access_token);
  return data;
}

export type BusinessIdentityResult = {
  verificationId: string;
  identifierType: 'PAN' | 'GSTIN';
  identifier: string;
  valid: boolean;
  provider: 'sandbox';
  verifiedAt: string;
  cached: boolean;
  legalName: string | null;
  tradeName?: string | null;
  entityType: string | null;
  taxpayerType?: string | null;
  registrationStatus: string | null;
  registrationDate?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  natureOfBusinessActivities?: string[];
  lastUpdatedAt?: string | null;
};

export async function verifyBusinessIdentity(identifierType: 'PAN' | 'GSTIN', identifier: string, name?: string, dateOfBirth?: string, businessId?: string) {
  const { data, error } = await supabase.functions.invoke<BusinessIdentityResult>('verify-business-identity', {
    body: { identifierType, identifier, name, dateOfBirth, businessId, consent: true },
  });
  if (error) {
    const context = error.context as Response | undefined;
    if (context) {
      const details = await context.clone().json().catch(() => null) as { error?: string } | null;
      if (details?.error) throw new Error(details.error);
    }
    throw error;
  }
  if (!data) throw new Error('The verification service returned no data.');
  return data;
}

type BusinessInput = {
  legalName: string; ownerName: string; pan: string; gstin: string; city: string; state: string;
  dineIn: boolean; alcohol: boolean; employees: number; turnover: number;
  entityType?: string; tradeName?: string; address?: string; pincode?: string;
  verificationId?: string; verificationType?: 'PAN' | 'GSTIN'; verifiedAt?: string;
};

export async function saveBusiness(input: BusinessInput) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in again to save your business.');
  const { data: business, error } = await supabase.from('business_profiles').insert({
    user_id: userData.user.id, created_by: userData.user.id, legal_name: input.legalName,
    trade_name: input.tradeName || input.legalName, entity_type: input.entityType || null, constitution: input.entityType || null,
    pan: input.pan || null, gstin: input.gstin || null,
    annual_turnover: input.turnover, employee_count: input.employees,
    email: userData.user.email ?? null,
    questionnaire: { dine_in: input.dineIn, alcohol: input.alcohol },
    status: 'active',
  }).select('id').single();
  if (error) throw error;
  if (input.city && input.state && /^[1-9]\d{5}$/.test(input.pincode ?? '')) {
    const { error: addressError } = await supabase.from('business_addresses').insert({
      business_id: business.id, type: 'principal', address_line_1: input.address || input.city, city: input.city,
      state: input.state, pincode: input.pincode!, ownership_type: 'rented', verified: input.verificationType === 'GSTIN',
    });
    if (addressError) throw addressError;
  }
  const verifiedField = input.verificationType?.toLowerCase();
  const { error: evidenceError } = await supabase.from('business_field_evidence').insert([
    ...(input.pan ? [{ business_id: business.id, field_name: 'pan', field_value: input.pan, source: verifiedField === 'pan' ? 'GOVERNMENT_API' : 'USER_INPUT', confidence: verifiedField === 'pan' ? 0.99 : 1, verification_status: verifiedField === 'pan' ? 'verified' : 'user_confirmed', last_verified_at: verifiedField === 'pan' ? input.verifiedAt : null }] : []),
    ...(input.gstin ? [{ business_id: business.id, field_name: 'gstin', field_value: input.gstin, source: verifiedField === 'gstin' ? 'GOVERNMENT_API' : 'USER_INPUT', confidence: verifiedField === 'gstin' ? 0.99 : 1, verification_status: verifiedField === 'gstin' ? 'verified' : 'user_confirmed', last_verified_at: verifiedField === 'gstin' ? input.verifiedAt : null }] : []),
  ]);
  if (evidenceError) throw evidenceError;
  if (input.verificationId) {
    const { error: verificationError } = await supabase.from('kyc_verifications').update({ business_id: business.id }).eq('id', input.verificationId);
    if (verificationError) throw verificationError;
  }
  return business.id;
}

// The legacy compliance scan can still return the old database fee during rollout.
const isFreeUdyam = (slug: string) => slug === 'udyam' || slug === 'udyam-registration';

export async function runComplianceScan(businessId: string): Promise<ComplianceItem[]> {
  const { data, error } = await supabase.rpc('run_compliance_scan', { target_business_id: businessId });
  if (error) throw error;
  return (data ?? []).map((row, index) => ({
    id: row.result_id, name: row.service_name, slug: row.service_slug,
    status: row.status as ComplianceItem['status'], fee: isFreeUdyam(row.service_slug) ? 0 : Number(row.service_fee), reason: row.reason,
    icon: ['🍽️', '▦', '🏬', '🏢', '₹', '◉', '®'][index] ?? '✓',
  }));
}

export async function chooseAndUploadDocument(businessId: string, type: string) {
  const picked = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in again to upload documents.');
  if (asset.size && asset.size > 10 * 1024 * 1024) throw new Error('Choose a PDF or image smaller than 10 MB.');
  const bytes = process.env.EXPO_OS === 'web' && asset.file
    ? await asset.file.arrayBuffer()
    : await new File(asset.uri).arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > 10 * 1024 * 1024) throw new Error('The document must be between 1 byte and 10 MB.');
  const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '-');
  const path = `${userData.user.id}/${businessId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await supabase.storage.from('business-documents').upload(path, bytes, { contentType: asset.mimeType ?? 'application/octet-stream' });
  if (uploadError) throw new Error(uploadError.message);
  const { data, error } = await supabase.from('documents').insert({
    business_id: businessId, type, storage_path: path, original_filename: asset.name,
    mime_type: asset.mimeType ?? 'application/octet-stream', uploaded_by: userData.user.id,
  }).select('id, original_filename').single();
  if (error) {
    await supabase.storage.from('business-documents').remove([path]);
    throw new Error(error.message);
  }
  return data;
}

export type BillExtraction = {
  extractionId: string;
  documentId: string;
  filename: string;
  model: string;
  confidence: number;
  warnings: string[];
  status: 'extracted' | 'reviewed' | 'added_to_books';
  extracted: {
    supplierName: string | null;
    supplierGstin: string | null;
    buyerGstin: string | null;
    invoiceNumber: string | null;
    invoiceDate: string | null;
    documentKind: 'INV' | 'C' | 'D';
    taxableValue: number | null;
    igst: number | null;
    cgst: number | null;
    sgst: number | null;
    cess: number | null;
    invoiceTotal: number | null;
    confidence: number;
    warnings: string[];
  };
};

export async function chooseAndExtractGstBill(businessId: string) {
  await requirePrivacyPurpose('ai_bill_extraction');
  const picked = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Please sign in again to upload a bill.');
  if (asset.size && asset.size > 10 * 1024 * 1024) throw new Error('Choose a JPG, PNG, or WEBP bill image smaller than 10 MB.');
  const bytes = process.env.EXPO_OS === 'web' && asset.file ? await asset.file.arrayBuffer() : await new File(asset.uri).arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > 10 * 1024 * 1024) throw new Error('The bill image must be between 1 byte and 10 MB.');
  const mimeType = asset.mimeType || (asset.name.toLowerCase().endsWith('.png') ? 'image/png' : asset.name.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) throw new Error('Bill AI currently supports JPG, PNG, and WEBP images.');
  const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '-');
  const path = `${userData.user.id}/${businessId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await supabase.storage.from('business-documents').upload(path, bytes, { contentType: mimeType });
  if (uploadError) throw new Error(uploadError.message);
  const { data: document, error: documentError } = await supabase.from('documents').insert({
    business_id: businessId, type: 'GST_PURCHASE_BILL', storage_path: path, original_filename: asset.name,
    mime_type: mimeType, uploaded_by: userData.user.id, source: 'USER_INPUT', ocr_status: 'pending',
  }).select('id').single();
  if (documentError) {
    await supabase.storage.from('business-documents').remove([path]);
    throw new Error(documentError.message);
  }
  return invokeOrThrow<BillExtraction>('bill-extractor', { action: 'extract', businessId, documentId: document.id });
}

export type ReviewedBillPurchase = {
  supplier: string; number: string; date: string; kind: 'INV' | 'C' | 'D';
  taxable: number; igst: number; cgst: number; sgst: number; cess: number;
};

export function addExtractedBillToBooks(businessId: string, extractionId: string, year: number, month: number, purchase: ReviewedBillPurchase) {
  return invokeOrThrow<{ extractionId: string; purchase: { books: ReviewedBillPurchase[]; revision: number } }>('bill-extractor', {
    action: 'add_to_books', businessId, extractionId, year, month, purchase, consent: true,
    approvalText: 'I reviewed this bill and approve adding it to GST purchase books.',
  });
}

export type OnboardingQuestion = {
  field_key: string;
  question_text: string;
  help_text: string | null;
  expected_answer_type: 'text' | 'boolean' | 'number' | 'choice' | 'document' | 'registration';
  options_json: string[];
  preferred_source: 'KNOWN' | 'CONNECTOR' | 'DOCUMENT' | 'USER';
  completion_percentage: number;
};

export type IntentResult = {
  intentId: string;
  sessionId: string;
  classification: {
    intentType: string;
    industry: string | null;
    subindustry: string | null;
    activities: string[];
    locationState: string | null;
    locationCity: string | null;
    entityPreference: string | null;
    existingBusinessLikely: boolean;
    missingCriticalFacts: string[];
    workflowPackCodes: string[];
    summary: string;
    confidence: number;
  };
  workflowPacks: { id: string; code: string; name: string }[];
  businesses: { id: string; legal_name: string | null; trade_name: string | null; entity_type: string | null; pan: string | null; gstin: string | null }[];
  selectedBusinessId: string | null;
  nextQuestion: OnboardingQuestion | null;
  source: 'ai' | 'fallback';
};

async function invokeOrThrow<T>(name: string, body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) {
    const response = error.context as Response | undefined;
    const detail = response ? await response.clone().json().catch(() => null) as { error?: string } | null : null;
    throw new Error(detail?.error ?? error.message);
  }
  if (!data) throw new Error('The service returned no data.');
  return data;
}

export function classifyBusinessIntent(message: string, existingBusinessId?: string) {
  return requirePrivacyPurpose('ai_assistance').then(()=>invokeOrThrow<IntentResult>('ai-intent-router', { message, existingBusinessId }));
}

export function saveOnboardingAnswer(sessionId: string, fieldKey: string, value: unknown, source: 'USER' | 'KNOWN' | 'CONNECTOR' | 'DOCUMENT' = 'USER', sourceReference?: string) {
  return invokeOrThrow<{ complete: boolean; nextQuestion: OnboardingQuestion | null; businessId: string | null }>('onboarding-engine', { action: 'answer', sessionId, fieldKey, value, source, sourceReference });
}

export function getNextOnboardingQuestion(sessionId: string) {
  return invokeOrThrow<{ complete: boolean; nextQuestion: OnboardingQuestion | null; businessId: string | null }>('onboarding-engine', { action: 'next', sessionId });
}

export function askRegisterBoxAi(question: string, providerConsent: boolean, businessId?: string) {
  return requirePrivacyPurpose('ai_assistance').then(()=>invokeOrThrow<{ answer: string; confidence: number; missingFacts: string[]; suggestedAction: string | null; actions: import('../../supabase/functions/_shared/gst-assistant-knowledge').GstAiAction[]; knowledgeVersion: string; source: 'qwen'|'workflow_guide' }>('registerbox-ai', { question, providerConsent, businessId }));
}

export function startDocumentLocker(businessId: string) {
  return invokeOrThrow<{ sessionId: string; authorizationUrl: string }>('document-locker', { action: 'start', businessId, consent: true });
}

export function fetchLockerDocuments(businessId: string, sessionId: string) {
  return invokeOrThrow<{ status: string; imported: number }>('document-locker', { action: 'fetch', businessId, sessionId });
}

export async function ensureDraftBusiness(intentId: string, suggestedName?: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Please sign in again.');
  const { data: intent, error: intentError } = await supabase.from('business_intents').select('existing_business_id').eq('id', intentId).single();
  if (intentError) throw intentError;
  if (intent?.existing_business_id) return intent.existing_business_id;
  const { data: business, error } = await supabase.from('business_profiles').insert({ user_id: auth.user.id, created_by: auth.user.id, legal_name: suggestedName?.trim() || 'New business', trade_name: suggestedName?.trim() || 'New business', status: 'draft' }).select('id').single();
  if (error) throw error;
  const { error: updateError } = await supabase.from('business_intents').update({ existing_business_id: business.id }).eq('id', intentId);
  if (updateError) throw updateError;
  return business.id;
}

export async function createCheckout(businessId: string, slugs: string[]) {
  if (slugs.some(slug => slug === 'fssai' || slug === 'fssai-licence')) {
    throw new Error('Open the Bengaluru food application to confirm Basic Registration eligibility before paying.');
  }
  const billable = slugs.filter(slug => !isFreeUdyam(slug));
  if (!billable.length) return { orderId: null, amount: 0 };
  const { data: services, error: servicesError } = await supabase.from('services').select('id, slug, service_fee').in('slug', billable);
  if (servicesError) throw servicesError;
  const subtotal = (services ?? []).reduce((sum, service) => sum + Number(service.service_fee), 0);
  if (!subtotal) return { orderId: null, amount: 0 };
  const tax = Math.round(subtotal * 0.18 * 100) / 100;
  const { data: order, error: orderError } = await supabase.from('orders').insert({ business_id: businessId, status: 'pending_payment', subtotal, tax, total: subtotal + tax }).select('id').single();
  if (orderError) throw orderError;
  const { error: itemsError } = await supabase.from('order_items').insert((services ?? []).map((service) => ({ order_id: order.id, service_id: service.id, service_fee: service.service_fee })));
  if (itemsError) throw itemsError;
  const { error: paymentError } = await supabase.from('payments').insert({ business_id: businessId, order_id: order.id, provider: 'pending_provider_configuration', amount: subtotal + tax, tax, status: 'CREATED' });
  if (paymentError) throw paymentError;
  return { orderId: order.id, amount: subtotal + tax };
}
