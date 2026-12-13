import { Outlet } from 'react-router'
import { usePendingCount } from '../hooks/usePendingCount'
import { ConnectionNotice } from './ConnectionNotice'
import { MobileTabBar } from './MobileTabBar'
import { NavBar } from './NavBar'

export function Layout() {
  const pending = usePendingCount()
  return (
    <div className="flex min-h-dvh flex-col">
      <NavBar pending={pending} />
      <main className="mx-auto w-full max-w-[110rem] flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-10">
        <ConnectionNotice />
        <Outlet />
      </main>
      <MobileTabBar pending={pending} />
    </div>
  )
}
