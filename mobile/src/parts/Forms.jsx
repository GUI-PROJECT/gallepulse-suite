import { Send, Star } from "lucide-react";
import { Button, Message, Sheet } from "../ui";
import { useData } from "../data/store";
import { sendEnquiry, sendReview, useSend } from "../data/send";

/* What happened to the last try, above the button. The text always stays. */
function Trouble({ phase, error }) {
  const offline = useData((s) => s.problem === "offline");
  if (phase === "failed")
    return (
      <Message kind="error" title="Not sent">
        {error.code === "network" ? "You need the internet for this. Your text is still here, so try again." : error.message + " Your text is still here."}
      </Message>
    );
  return offline ? <Message kind="offline" title="You need the internet to send this">You can write now and send it later.</Message> : null;
}
const SendButton = ({ phase, children, ...rest }) => (
  <Button type="submit" className="wide" icon={Send} busy={phase === "sending" && "Sending"} {...rest}>{phase === "failed" ? "Try again" : children}</Button>
);
const Left = ({ text, most }) => <span className="small muted">{text.length} of {most}</span>;

function ReviewForm({ place, own, leave }) {
  const { values, change, submit, phase, error } = useSend(
    "review:" + place.id, { stars: own?.stars ?? 0, comment: own?.comment ?? "" }, (id, v) => sendReview(place.id, id, v),
  );
  if (phase === "sent")
    return <><Message kind="done" title="Thank you. It will appear after a check." /><Button className="wide" onClick={leave}>Close</Button></>;
  const locked = phase === "sending";
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <p className="muted">{place.name}</p>
      <fieldset disabled={locked}>
        <legend className="mb-2 font-semibold">Your stars</legend>
        <div className="star-pick">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={n <= values.stars ? "full" : ""}>
              <input type="radio" name="stars" required checked={values.stars === n} onChange={() => change({ stars: n })} aria-label={n === 1 ? "1 star" : n + " stars"} />
              <Star size={34} strokeWidth={1.5} aria-hidden="true" />
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1 font-semibold">
        Your comment
        <textarea className="field" rows={4} maxLength={500} required readOnly={locked} value={values.comment} onChange={(e) => change({ comment: e.target.value })} />
        <Left text={values.comment} most={500} />
      </label>
      <Trouble {...{ phase, error }} />
      <SendButton phase={phase} disabled={!values.stars || !values.comment.trim()}>Send review</SendButton>
    </form>
  );
}
export const ReviewSheet = ({ place, own, close }) => (
  <Sheet title={own ? "Edit your review" : "Write a review"} close={close}>{(leave) => <ReviewForm {...{ place, own, leave }} />}</Sheet>
);

function EnquiryForm({ about, subject, hint, leave }) {
  const known = useData.getState().mine?.name ?? "";
  const { values, change, submit, phase, error } = useSend(
    "enquiry:" + subject, { name: known, email: "", message: "" }, (id, v) => sendEnquiry(subject, id, v),
  );
  if (phase === "sent")
    return <><Message kind="done" title="Your enquiry was sent">The GallePulse desk has it.</Message><Button className="wide" onClick={leave}>Close</Button></>;
  const locked = phase === "sending";
  const ready = values.name.trim() && /^\S+@\S+\.\S+$/.test(values.email.trim()) && values.message.trim().length >= 10;
  const field = (key) => ({ className: "field", required: true, readOnly: locked, value: values[key], onChange: (e) => change({ [key]: e.target.value }) });
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <p className="muted">{about}</p>
      <label className="grid gap-1 font-semibold">Your name<input {...field("name")} autoComplete="name" maxLength={60} /></label>
      <label className="grid gap-1 font-semibold">Your email<input {...field("email")} type="email" autoComplete="email" maxLength={120} /></label>
      <label className="grid gap-1 font-semibold">
        Your message
        <textarea {...field("message")} rows={4} maxLength={500} placeholder={hint} />
        <span className="small muted">{values.message.trim().length < 10 ? "At least 10 letters" : `${values.message.length} of 500`}</span>
      </label>
      <Trouble {...{ phase, error }} />
      <SendButton phase={phase} disabled={!ready}>Send enquiry</SendButton>
    </form>
  );
}
/* For hotels now, and for general questions in Step 5. */
export const EnquirySheet = ({ title = "Send an enquiry", close, ...rest }) => (
  <Sheet title={title} close={close}>{(leave) => <EnquiryForm {...rest} leave={leave} />}</Sheet>
);
