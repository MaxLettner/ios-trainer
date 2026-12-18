import '../styles/home.css'

const render = (root: HTMLElement): void => {
  root.innerHTML = `
    <header class="home-header"><h1>Crosstrainer</h1></header>
    <p class="home-empty">Noch keine Trainings</p>
  `
}

export default render
