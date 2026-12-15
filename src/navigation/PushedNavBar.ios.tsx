import { usePushedNavBar, type PushedNavBarProps } from './pushedPage'

export default function PushedNavBar({ componentId, title, right, titleComponent }: PushedNavBarProps) {
  usePushedNavBar(componentId, title, right, titleComponent)
  return null
}
