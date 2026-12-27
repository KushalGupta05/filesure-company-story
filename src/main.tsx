import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import source from './data/filings.json?raw'
import { buildStory } from './data/story'
import { App } from './App'
import './styles.css'

const story = buildStory(source)
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App story={story} />
  </StrictMode>,
)
