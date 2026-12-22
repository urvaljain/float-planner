import { useState } from "react";
import { shareFragment } from "../../lib/float/plan-storage";
import type { Plan } from "../../lib/float/types";

export function SharePlan({ plan, invalidShare }: { plan: Plan; invalidShare: boolean }) {
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);

  function url() {
    return new URL(shareFragment(plan), window.location.origin + window.location.pathname).href;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setManualCopy(false);
    } catch {
      setCopied(false);
      setManualCopy(true);
    }
  }

  return (
    <div className="share-plan">
      <button type="button" className="button button-outline" onClick={copy}>Copy plan link</button>
      <p className="small-note">Anyone with the link can see your plan amounts.</p>
      {copied && <p className="small-note" role="status">Plan link copied.</p>}
      {manualCopy && <label className="share-field">Select and copy this link<input readOnly value={url()} onFocus={(event) => event.currentTarget.select()} /></label>}
      {invalidShare && <p className="validation" role="status">This shared plan link could not be opened.</p>}
    </div>
  );
}
