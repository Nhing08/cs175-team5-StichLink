import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'StitchLink — Alterations, connected',
  description: 'A convenient clothing alteration service that solves customers\' problems, offering upfront flat pricing, pickup and return delivery, and order tracking from start to finish.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  )
}
