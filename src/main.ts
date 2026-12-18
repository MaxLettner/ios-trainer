import { registerSW } from 'virtual:pwa-register'
import * as router from './router.ts'
import home from './views/home.view.ts'
import './styles/index.css'

registerSW({ immediate: true })

router.add('/', home)
router.start(document.getElementById('app') as HTMLElement)
