export function ConfidenceField({
  name,
  value,
  onChange,
  legend = '你对这次判断有多大把握？（1 最低，5 最高）',
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
  legend?: string;
}) {
  return (
    <fieldset className="learn-scale">
      <legend>{legend}</legend>
      <div className="learn-scale__options">
        {[1, 2, 3, 4, 5].map((item) => (
          <label key={item}>
            <input
              type="radio"
              name={name}
              checked={value === item}
              onChange={() => onChange(item)}
            />
            <span>{item}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
