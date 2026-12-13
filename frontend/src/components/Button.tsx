import type { ButtonHTMLAttributes, Ref } from 'react'
import { buttonClass, type ButtonVariant } from './buttonClass'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  // React 19 passes ref as a prop; the Menu button needs it to take focus back.
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'primary', className = '', ...props }: Props) {
  return <button className={`${buttonClass(variant)} ${className}`} {...props} />
}
