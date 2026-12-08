import React, { useRef } from "react";
import { motion } from "framer-motion";
import Reveal from "./Reveal";
import { useDeckShuffle } from "./animations/hooks";
import { deckCard } from "./animations/presets";

const testimonials = [
  {
    quote: "The jollof tastes like a Saturday party. I order every Friday.",
    author: "Tolu A.",
  },
  {
    quote: "Fast pickup, hot food, and the shawarma is unreal.",
    author: "Chinedu O.",
  },
  {
    quote: "Love that I can order ahead and skip the queue at lunch.",
    author: "Amaka E.",
  },
];

const TestimonialStack = () => {
  const deckRef = useRef(null);
  const {
    order,
    step,
    setKeyboardFocus,
    userPaused,
    togglePaused,
    reduceMotion,
  } = useDeckShuffle(testimonials.length, deckRef);

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      step();
    }
  };

  return (
    <Reveal delay={0.08} y={24}>
      <div
        ref={deckRef}
        className="relative mx-auto h-[340px] w-full max-w-[430px] cursor-pointer rounded-[26px] outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-offset-4 focus-visible:ring-offset-tomato sm:h-[370px]"
        // A click or tap also focuses the deck, so only keyboard focus pauses it.
        onFocus={(event) =>
          setKeyboardFocus(event.currentTarget.matches(":focus-visible"))
        }
        onBlur={() => setKeyboardFocus(false)}
        onClick={step}
        onKeyDown={handleKeyDown}
        role="group"
        aria-label="Customer reviews. They change every few seconds; tap or press Enter to see the next one. They hold still while this has keyboard focus, or use the pause button below."
        tabIndex={0}
      >
        {testimonials.map((testimonial, index) => {
          const position = order.indexOf(index);
          return (
            <motion.div
              key={testimonial.author}
              className="absolute inset-x-0 top-0 h-[290px] sm:h-[315px]"
              style={{ zIndex: testimonials.length - position }}
              {...deckCard(position, reduceMotion)}
            >
              <figure className="testimonial-card flex h-full flex-col bg-cream p-7 text-ink shadow-[0_22px_45px_rgba(90,10,5,0.24)] sm:p-8">
                <div
                  aria-label="5 out of 5 stars"
                  className="flex items-center gap-1 text-[15px] leading-none text-gold"
                >
                  <span aria-hidden="true">★★★★★</span>
                </div>

                <blockquote className="mt-5 flex-1 font-display text-[19px] font-extrabold leading-[1.3] tracking-[-0.02em] text-ink sm:text-[21px]">
                  “{testimonial.quote}”
                </blockquote>

                <figcaption className="mt-5 text-[13px] font-semibold text-ink/45 sm:text-[14px]">
                  {testimonial.author}
                </figcaption>
              </figure>
            </motion.div>
          );
        })}
      </div>

      {/* WCAG 2.2.2: a mouse or touch way to stop the auto-shuffle. With
          reduced motion the deck never moves on its own, so no button. */}
      {!reduceMotion && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={togglePaused}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-cream/35 px-4 text-[12px] font-bold text-cream transition-colors hover:border-cream/70 hover:bg-cream/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {userPaused ? (
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
                <path d="M3 1.8v8.4L10 6z" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
                <path d="M3 2h2v8H3zM7 2h2v8H7z" fill="currentColor" />
              </svg>
            )}
            {userPaused ? "Play reviews" : "Pause reviews"}
          </button>
        </div>
      )}
    </Reveal>
  );
};

// Phones and tablets stack the heading over the deck; from `lg` up they sit
// side by side, heading on the left.
const Testimonials = () => (
  <section className="overflow-hidden bg-tomato px-5 py-20 text-cream sm:px-8 md:py-28 lg:px-16">
    <div className="mx-auto grid w-full max-w-[1312px] items-center gap-12 sm:gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 xl:gap-24">
      <Reveal className="text-center lg:text-left">
        <p className="font-display text-[10px] font-bold uppercase tracking-[0.32em] text-gold sm:text-[11px]">
          Word on the street
        </p>
        <h2 className="mt-4 font-display text-[clamp(2.4rem,5.2vw,4.6rem)] font-black leading-[0.92] tracking-[-0.05em] text-cream">
          People queue for this box.
        </h2>
      </Reveal>

      <TestimonialStack />
    </div>
  </section>
);

export default Testimonials;
