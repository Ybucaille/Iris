const PATHS = {
  camera: 'M4 8.5h3.2L9 6h6l1.8 2.5H20V18H4ZM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  photo: 'M4 5h16v14H4ZM4 16l5-5 4.5 4.5M12.5 14.5 15 12l5 5',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
