import {Sun,Moon} from 'lucide-react'
import {useTheme} from '../context/ThemeContext'

export default function ThemeToggle({className=''}) {
  const {theme,toggleTheme}=useTheme()
  const dark=theme==='dark'
  const label=dark?'Switch to light mode':'Switch to dark mode'
  return <button type="button" className={'cm-switch '+className} onClick={toggleTheme} title={label} aria-label={label}>
    <Sun size={15}/><Moon size={15}/>
  </button>
}
