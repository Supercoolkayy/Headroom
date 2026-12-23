export function Brand({ light = false }: { light?: boolean }) {
  return (
    <a href="#/" className="brand" aria-label="Headroom home">
      <img src={light ? "/h-light.svg" : "/h.svg"} alt="" width="38" height="38" />
      Headroom
    </a>
  );
}
export function Plane() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m2 10 20-7-5.8 17.3-6.9-5.2L22 3 7.2 12.7 2 10Zm5.2 2.7 1.2 6 3.2-2.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
