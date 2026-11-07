'use client'

import { FormEvent, useState } from 'react'
import { BrandHeader } from './components/brand-header'
import { BrandFooter } from './components/brand-footer'
import { AuthPage } from './pages/auth'

export default function StitchLinkApp() {
  const [signedIn, setSignedIn] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSignedIn(true)
  }

  return (
    <>
      <BrandHeader />
      {signedIn ? null : <AuthPage onSubmit={submit} />}
      <BrandFooter />
    </>
  )
}
