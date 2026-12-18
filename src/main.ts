import { registerSW } from 'virtual:pwa-register'
import * as router from './router.ts'
import home from './views/home.view.ts'
import capture from './views/capture.view.ts'
import review from './views/review.view.ts'
import detail from './views/detail.view.ts'
import './styles/index.css'

registerSW({ immediate: true })
navigator.storage?.persist?.()

router.add('/', home)
router.add('/neu', capture)
router.add('/neu/pruefen', review)
router.add('/training/:id', detail)
router.add('/training/:id/bearbeiten', review)
router.start(document.getElementById('app') as HTMLElement)
