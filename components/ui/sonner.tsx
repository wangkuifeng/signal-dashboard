"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-slate-950/80 group-[.toaster]:backdrop-blur-xl group-[.toaster]:text-slate-200 group-[.toaster]:border-slate-800/60 group-[.toaster]:shadow-[0_0_20px_-5px_rgba(6,182,212,0.3)]",
          description: "group-[.toast]:text-slate-400",
          actionButton:
            "group-[.toast]:bg-cyan-600 group-[.toast]:text-white",
          cancelButton:
            "group-[.toast]:bg-slate-800 group-[.toast]:text-slate-300",
          success: "group-[.toaster]:border-emerald-500/30 group-[.toaster]:shadow-[0_0_20px_-5px_rgba(16,185,129,0.3)]",
          error: "group-[.toaster]:border-red-500/30 group-[.toaster]:shadow-[0_0_20px_-5px_rgba(239,68,68,0.3)]",
          warning: "group-[.toaster]:border-amber-500/30 group-[.toaster]:shadow-[0_0_20px_-5px_rgba(245,158,11,0.3)]",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }