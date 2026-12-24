import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { AuthProvider } from './contexts/AuthContext'
import { EmpresaProvider } from './contexts/EmpresaContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { Analytics } from '@vercel/analytics/react'
import { antesDeEnviarAnalytics } from './utils/analyticsPrivacidade'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <EmpresaProvider> 
        <ThemeProvider>
          <App />
          <Analytics beforeSend={antesDeEnviarAnalytics} />
        </ThemeProvider>
      </EmpresaProvider>
    </AuthProvider>
  </React.StrictMode>,
)
