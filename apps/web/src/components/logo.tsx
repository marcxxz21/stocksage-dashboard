/** One face, split down the middle: a bull on the left, a bear on the right. Keep app/icon.svg in step. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0.5 0.5 46 46" className={className} aria-hidden="true">
      <path
        className="fill-gain"
        fillRule="evenodd"
        d="M23 12.500H18.500C12.500 12.500 9 9.500 8.500 3C2 8.500 1.800 17.500 8.300 20.300L3.500 21.800C5 25.800 8 27.300 10.800 27C11.800 31 13.300 33.500 14.300 37C15.500 41.500 18.500 44 23 44ZM12.800 23L19.800 26.200C17.500 27.800 13.800 26.800 12.800 23ZM17.200 36.500C18.600 36 20.200 36.700 20.600 38.300C19 38.700 17.600 38 17.200 36.500Z"
      />
      <path
        className="fill-loss"
        fillRule="evenodd"
        d="M25 11.500C28.300 11.500 31 11.900 33.300 12.900C34.900 9.700 38.300 8.600 41.400 10.300C45 12.300 45.500 17 42.600 19.700C44.600 24.500 44.200 29.300 41 32.600C39 34.600 37.300 35.300 36.300 37.500C34.500 42 31.500 44 25 44ZM35.200 23L28.200 26.200C30.500 27.800 34.200 26.800 35.200 23ZM25 33H28.800C30.200 33 30.700 34.500 29.700 35.400L25 39.200Z"
      />
    </svg>
  );
}
