/** One option of a `UiChoiceGroup`. */
export interface ChoiceOption<V extends string | number> {
  value: V;
  label: string;
  description?: string;
  disabled?: boolean;
  /** Why the option is unavailable; shown under the label and read out with it. */
  disabledReason?: string;
}
