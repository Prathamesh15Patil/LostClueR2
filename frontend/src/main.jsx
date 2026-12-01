import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router'
import { Flip, ToastContainer } from 'react-toastify'
import ConnectionBanner from './components/shared/ConnectionBanner'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ConnectionBanner />
      <App />
      <ToastContainer
        theme="dark"
        position="bottom-center"
        transition={Flip}
        newestOnTop
        limit={1}
      />
    </BrowserRouter>
  </StrictMode>,
)
