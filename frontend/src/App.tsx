import { Routes, Route } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Overview } from '@/pages/Overview'
import { Inputs } from '@/pages/Inputs'
import { Results } from '@/pages/Results'
import { Tools } from '@/pages/Tools'
import { References } from '@/pages/References'
import { RealWorld } from '@/pages/RealWorld'
import { Learning } from '@/pages/Learning'
import { Glossary } from '@/pages/Glossary'

export default function App() {
  return (
    <TooltipProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/inputs" element={<Inputs />} />
            <Route path="/results" element={<Results />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/references" element={<References />} />
            <Route path="/real-world" element={<RealWorld />} />
            <Route path="/learning" element={<Learning />} />
            <Route path="/glossary" element={<Glossary />} />
          </Routes>
        </main>
        <Footer />
      </div>
      <Toaster />
    </TooltipProvider>
  )
}
