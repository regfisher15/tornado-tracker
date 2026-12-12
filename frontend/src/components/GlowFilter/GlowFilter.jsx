// Neon glow for map lines: a blurred copy layered under the sharp originals, so each
// line glows in its own color. Apply it from CSS with `filter: url(#<id>)`.
const GlowFilter = ({ id, blur = 2.5 }) => (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
    <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
      <feGaussianBlur stdDeviation={blur} result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </svg>
);

export default GlowFilter;
