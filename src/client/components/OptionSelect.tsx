import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";

/** A Select over a short fixed list of labelled values. */
export function OptionSelect({
  value,
  options,
  onChange,
  label,
  testId,
  placeholder,
}: {
  value: string | null;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  label: string;
  testId?: string;
  placeholder?: string;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onChange(next);
      }}
    >
      <SelectTrigger
        aria-label={label}
        data-testid={testId}
        className="min-w-40"
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
