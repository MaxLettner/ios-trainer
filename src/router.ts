export type Cleanup = () => void
export type View = (root: HTMLElement, params: Record<string, string>) => Cleanup|void|Promise<Cleanup|void>

interface IRoute { pattern: RegExp, keys: string[], view: View }

const routes: IRoute[] = []
let cleanup: Cleanup|void

// turns '/training/:id' into a regex with named keys
export const add = (path: string, view: View): void => {
  const keys: string[] = []
  const source: string = path.replace(/:(\w+)/g, (_m: string, key: string) => {
    keys.push(key)
    return '([^/]+)'
  })
  routes.push({ pattern: new RegExp(`^${source}$`), keys, view })
}

export const go = (path: string): void => {
  location.hash = `#${path}`
}

const resolve = async(root: HTMLElement): Promise<void> => {
  const path: string = location.hash.slice(1) || '/'
  if(cleanup) cleanup()
  cleanup = undefined
  root.replaceChildren()
  window.scrollTo(0, 0)

  for(const route of routes) {
    const match: RegExpMatchArray|null = path.match(route.pattern)
    if(!match) continue
    const params: Record<string, string> = {}
    route.keys.forEach((key: string, i: number) => params[key] = decodeURIComponent(match[i + 1]))
    cleanup = await route.view(root, params)
    return
  }
  go('/')
}

export const start = (root: HTMLElement): void => {
  window.addEventListener('hashchange', () => resolve(root))
  resolve(root)
}
