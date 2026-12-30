import { ButtonChoice } from '@/components/ui/choice'

/** How high the bought legs are. */
export function LegChoice({ value, onPick }: { value: number; onPick: (height: 100 | 150) => void }) {
  return (
    <ButtonChoice
      className="mt-1 gap-2"
      label="Крачета"
      value={value as 100 | 150}
      options={[
        [100, '10 см'],
        [150, '15 см'],
      ]}
      onPick={onPick}
    />
  )
}
