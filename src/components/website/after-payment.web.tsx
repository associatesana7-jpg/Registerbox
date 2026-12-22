import { Link } from 'expo-router';
import './after-payment.css';

export const supportSummary = 'Track paid orders and linked applications in your workspace. Request a follow-up and see your dedicated coordinator once assigned.';

export function AfterPayment() {
  return <section className="rb-after" id="after-payment" aria-labelledby="rb-after-title">
    <div><span>AFTER PAYMENT</span><h2 id="rb-after-title">Who’s handling my application?</h2>
      <Link href="/dashboard">Open my workspace ↗</Link></div>
    <div><h3>Find your contact</h3><p>Your paid order shows your dedicated coordinator once assigned. Until then, contact the team with your case reference or request a follow-up.</p></div>
    <div><h3>Check what changed</h3><p>See recent updates from payment confirmation onward. Open a linked application for its filing stage and next step. Payment alone does not mean it’s filed.</p></div>
    <div><h3>Choose your updates</h3><p>Where enabled, automatic updates go to your verified email. You can turn them off in your workspace.</p></div>
  </section>;
}
