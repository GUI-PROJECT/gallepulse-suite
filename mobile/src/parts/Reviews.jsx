import { useState } from "react";
import { PenLine } from "lucide-react";
import { Button } from "../ui";
import { useData } from "../data/store";
import { rating } from "../data/find";
import { GuestStars } from "./PlaceCard";
import { ReviewSheet } from "./Forms";

const states = { pending: "Waiting for a check", approved: "Published", rejected: "Not published" };
export const RatingLine = ({ reviews }) => {
  const { count, average } = rating(reviews);
  if (!count) return <p className="rating muted">No reviews yet</p>;
  return (
    <p className="rating">
      <GuestStars value={average} />
      <span><strong>{average.toFixed(1)}</strong> from {count} guest {count === 1 ? "review" : "reviews"}</span>
    </p>
  );
};
function Review({ review, note }) {
  return (
    <li>
      <p className="rating"><GuestStars value={review.stars} size={15} /><span className="sr-only">{review.stars} of 5 stars</span>{note && <strong className="small">{note}</strong>}</p>
      <p>{review.comment}</p>
    </li>
  );
}
export default function Reviews({ place, reviews }) {
  const own = useData((s) => s.mine?.reviews?.find((r) => r.place === place.id));
  const [writing, setWriting] = useState(false);
  const [all, setAll] = useState(false);
  const others = reviews.filter((r) => r.id !== own?.id && r.comment);
  return (
    <section className="grid gap-3" aria-labelledby="reviews">
      <h2 id="reviews">Guest reviews</h2>
      <RatingLine reviews={reviews} />
      {(own || others.length > 0) && (
        <ul className="reviews">
          {own && <Review review={own} note={`Your review · ${states[own.status] ?? own.status}`} />}
          {(all ? others : others.slice(0, 3)).map((r) => <Review key={r.id} review={r} />)}
        </ul>
      )}
      {!all && others.length > 3 && <button type="button" className="text-button" onClick={() => setAll(true)}>Show all {others.length} reviews</button>}
      {place.status === "published" && <Button kind="quiet" icon={PenLine} onClick={() => setWriting(true)}>{own ? "Edit your review" : "Write a review"}</Button>}
      {writing && <ReviewSheet {...{ place, own }} close={() => setWriting(false)} />}
    </section>
  );
}
