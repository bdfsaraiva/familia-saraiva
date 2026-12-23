interface Props<T extends string> {
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
}

export function Toggle<T extends string>({ options, value, onChange }: Props<T>) {
  return options.map(([option, label]) => (
    <button key={option} aria-pressed={option === value} onClick={() => onChange(option)}>
      {label}
    </button>
  ));
}
