import { el } from '../ui.js';

const UPDATED = '30 December 2026';

/** Privacy page: keep every sentence true to what the code does. Google Analytics page views only (see js/analytics.js), progress only in localStorage. */
export default function privacy() {
  return el(`<div>
    <h1>Privacy</h1>
    <p class="muted">KCET Prep (pu.sirigannada.in) is a free, open-source, non-profit app published by Sirigannada and maintained by Devaraj K. This page covers this site only. Last updated: ${UPDATED}.</p>
    <div class="card">
      <h3 style="margin-top:0">What stays on your device</h3>
      <p class="muted">Your progress, test results, streak, flashcard schedule, study plan, bookmarks, mistake tags and settings are saved only in this browser's storage on your phone or computer. They are never sent to us or anyone else. "Export backup" in Settings writes them to a file you keep; clearing the site's data deletes them. A class test link from a lecturer holds only the list of questions; opening it sends us nothing. After a class test you can type your name to make a one-line result. The name is saved only in this browser, and the result goes to your lecturer only if you send it yourself, for example on WhatsApp.</p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">No account. Visit counts only.</h3>
      <p class="muted">There is no sign-up and no login. To know how many students use the app and from where, the live site loads Google Analytics. It records that a visit happened, which part of the app was opened (for example "chapter", "tests", or "lesson" and "paper" for the public lesson and question-paper pages; never which chapter, question or search), the country and the type of device and browser. It also records two milestones: that a first question was answered on this phone, and that a practice set or test was finished (daily, chapter or test, never the score or the subject). It sets a cookie so that one phone is counted as one visitor rather than once per visit. Advertising features ("Google Signals" and ad personalisation) are switched off, and nothing is sold or used for ads. If your browser sends "Do Not Track", no analytics loads at all. Google processes this data under its own <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">privacy policy</a>. Cloudflare, which hosts the site, also keeps server-side totals of pages requested, country and browser type, and like any web server sees your network address in order to send the page.</p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Outside services</h3>
      <p class="muted">The maths formula renderer (KaTeX) and the Archivo font load from public CDNs; those servers see the same request any web page makes. The feedback form is on Google Forms and the source code is on GitHub, each under its own privacy policy. Give an email in the form only if you want a reply. The optional daily reminder in Settings is an event you add to your own calendar (Google Calendar or a calendar file). We do not see it or your calendar, and it holds only the reminder text and a link to this app.</p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">The KCET cut-off assistant (the "Ask KCET cut-offs (beta)" button)</h3>
      <p class="muted">The button opens an assistant called Nikhara. It is run by Revelation Software Labs (RSL) on its own server at nikhara.sirigannada.in, not by this site. Every page of this site loads the button's small script from that server, so that server sees your network address, as any server does when a page loads a file from it. The chat itself loads only when you press the button. What you type or say into it goes to RSL's server. This site cannot see or hear what you type or say into the chat, and the chat cannot see your progress here.</p>
      <p class="muted">No account and no cookie: you do not sign in. So that the chat is still there after you reload the page, it keeps one random key for the conversation in this browser tab. The key holds nothing about you, and it is removed when you press "New chat" or close the tab.</p>
      <p class="muted">If the chat shows a Talk button, you can also talk to it. The browser asks for the microphone only when you press Talk. Your voice is then sent to ElevenLabs, a company outside this service, to be turned into text, and the text of the answer is sent there to be spoken. We do not keep the recording. ElevenLabs may keep it under its own terms. The text of what you said is kept like a typed message. Please do not say your name, phone number or other personal details.</p>
      <p class="muted">To answer, RSL's server sends your question to Anthropic's Claude service, together with up to eight earlier messages from the same conversation (for example a rank or category you gave) and the matching rows of KEA's published cut-off lists. Claude writes the wording of the reply. Every rank and cut-off figure in a reply is taken from KEA's lists and checked by RSL's software before you see it; a reply whose figures do not match the lists is not shown. Anthropic handles this text under its own privacy policy. On busy days, or if the service is unavailable, a simpler reply made without Claude is shown instead.</p>
      <p class="muted">What is kept: each question you type and the assistant's reply are saved on RSL's server in Sweden (EU), with the time and the details read from them (such as a rank or category). No name, email or network address is saved with them. They are kept for 90 days and then deleted; the server's backup copies hold them for up to 14 days longer. RSL uses them to check that the answers are correct and to improve the assistant. Please do not type your name, phone number, application number or other personal details into the chat; it does not need them.</p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Other Sirigannada apps</h3>
      <p class="muted">Sirigannada's Kannada dictionary and library at www.sirigannada.in and any other app under the same name are separate sites with separate storage and their own privacy pages. Nothing you save here is shared with them. <a href="https://www.sirigannada.in/apps" rel="noopener">See all Sirigannada apps →</a></p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Changes and questions</h3>
      <p class="muted">If this page changes, its date changes; earlier versions are on <a href="https://github.com/devudilip/kar-pu" target="_blank" rel="noopener">GitHub</a>. Questions go through the <a href="https://forms.gle/YW9CKJa22dX5C2ph8" target="_blank" rel="noopener">feedback form</a>.</p>
    </div>
    <p><a class="btn secondary" href="#/settings">← Back to Settings</a></p>
  </div>`);
}
