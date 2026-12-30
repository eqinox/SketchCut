import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'

export function FormIntro({ form }: { form: CabinetForm }) {
  const { attached, isEdit, typeId } = form
  return (
    <DialogHeader>
      <DialogTitle>
        {attached.length > 0 ? 'Комбинация' : isEdit ? 'Редактирай шкаф' : 'Добави шкаф'}
      </DialogTitle>
      <DialogDescription>
        {attached.length > 0
          ? 'Чертежът е общ. Промените по размери и всичко останало се записват върху оригиналните шкафове. Всеки от тях си остава отделен и се отваря сам.'
          : typeId === 'bed'
          ? 'Матракът плюс 50 мм е леглото. Дъното е отвън, плотът влиза между страниците.'
          : typeId === 'vanity'
          ? 'Седяща маса. Плотът минава над отвора за краката. Под отвора няма дъно и цокъл.'
          : typeId === 'nightstand'
          ? 'Размерите са външни в мм — плотът е пълната широчина и дълбочина. Детайлите и кантът се смятат автоматично.'
          : typeId === 'section'
            ? 'Размерите са външни в мм — плотът влиза между страниците. Детайлите и кантът се смятат автоматично.'
            : typeId === 'box'
            ? 'Проста кутия: страници, дъно и плот между тях. Размерите са външни в мм. Всичко останало се добавя по-долу.'
            : typeId === 'wardrobe'
              ? 'Размерите са външни в мм — дъно с цокъл, плот между страниците, 2 плъзгащи врати.'
            : typeId === 'kitchen-wall'
              ? 'Размерите са на корпуса в мм. Окачва се на стената. Детайлите и кантът се смятат автоматично.'
              : 'Размерите са на корпуса в мм. Крачетата са отделно. Детайлите и кантът се смятат автоматично.'}
      </DialogDescription>
    </DialogHeader>
  )
}
