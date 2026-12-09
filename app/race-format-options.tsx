import "./race-format-options.css";

type FormatMode = "words" | "time";
type Props = {
 label: string;
 mode: FormatMode;
 amount: number;
 words: readonly number[];
 seconds: readonly number[];
 disabled?: boolean;
 onSelect: (mode: FormatMode, amount: number) => void;
};

export function RaceFormatOptions({label,mode,amount,words,seconds,disabled,onSelect}:Props) {
 return <fieldset className="race-format" disabled={disabled}>
  <legend>{label}</legend>
  <div className="race-format-grid">
   {([
    {mode:"words", label:"So‘z", unit:"so‘z", options:words},
    {mode:"time", label:"Vaqt", unit:"soniya", options:seconds},
   ] as const).map(group=><div className={`race-format-group race-format-${group.mode}`} role="group" aria-label={group.label} key={group.mode}>
    <span className="race-format-label" aria-hidden="true">{group.label}</span>
    <div className="race-format-values">
     {group.options.map(n=><button key={n} type="button" aria-pressed={mode===group.mode&&amount===n}
       onClick={()=>onSelect(group.mode,n)}>{n} <span>{group.unit}</span></button>)}
    </div>
   </div>)}
  </div>
 </fieldset>;
}
