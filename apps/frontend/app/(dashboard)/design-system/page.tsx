'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Palette, Type, MousePointerClick, Layout, Badge as BadgeIcon, FormInput, BarChart3, Layers, Sparkles } from 'lucide-react';

export default function DesignSystemPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 pb-16">
      {/* HEADER */}
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-emerald-500" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Design System</h1>
            <p className="text-sm text-muted-foreground">Tier-1 Enterprise Visual Language -- ProManage v40T</p>
          </div>
        </div>
      </header>

      {/* 1. COLOR TOKENS */}
      <Section icon={Palette} title="Color Tokens" description="CSS variables --pm-* yang digunakan konsisten di seluruh aplikasi">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <ColorSwatch label="pm-bg-app" varName="--pm-bg-app" />
          <ColorSwatch label="pm-bg-surface" varName="--pm-bg-surface" />
          <ColorSwatch label="pm-bg-surface-2" varName="--pm-bg-surface-2" />
          <ColorSwatch label="pm-text-primary" varName="--pm-text-primary" />
          <ColorSwatch label="pm-text-secondary" varName="--pm-text-secondary" />
          <ColorSwatch label="pm-border" varName="--pm-border" />
          <ColorSwatch label="pm-glass" varName="--pm-glass" />
          <ColorSwatch label="accent-emerald" varName="--pm-accent-emerald" />
          <ColorSwatch label="accent-cyan" varName="--pm-accent-cyan" />
          <ColorSwatch label="accent-amber" varName="--pm-accent-amber" />
          <ColorSwatch label="accent-rose" varName="--pm-accent-rose" />
          <ColorSwatch label="accent-violet" varName="--pm-accent-violet" />
        </div>
      </Section>

      {/* 2. TYPOGRAPHY */}
      <Section icon={Type} title="Typography" description="Skala tipografi dengan Inter + JetBrains Mono">
        <Card className="pm-panel">
          <CardContent className="space-y-4 py-6">
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Display / 3xl bold</p>
              <p className="text-3xl font-bold">Kelola Proyek Konstruksi SDA</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Heading / xl semibold</p>
              <p className="text-xl font-semibold">Time Schedule &amp; S-Curve</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Body / base</p>
              <p className="text-base">Platform terintegrasi sesuai standar PUPR.</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Caption / xs muted</p>
              <p className="text-xs text-muted-foreground">Total 5 proyek aktif -- diperbarui 2 jam lalu</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Mono / numeric</p>
              <p className="font-mono text-sm">Rp 5.654.865.033 / T.01.a.1.2 / 15.500 m3</p>
            </div>
          </CardContent>
        </Card>
      </Section>

      {/* 3. BUTTONS */}
      <Section icon={MousePointerClick} title="Buttons" description="Primary, secondary, outline, ghost + sizes">
        <Card className="pm-panel">
          <CardContent className="space-y-4 py-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Small</Button>
              <Button>Default</Button>
              <Button size="lg">Large</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled>Disabled</Button>
              <Button variant="outline" disabled>Disabled Outline</Button>
            </div>
          </CardContent>
        </Card>
      </Section>

      {/* 4. CARDS */}
      <Section icon={Layout} title="Cards" description="Regular, KPI with edge glow, watermark, elevated">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="pm-panel">
            <CardHeader>
              <CardTitle>Regular Panel</CardTitle>
              <CardDescription>pm-panel: solid 96% + border subtle</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Untuk container data-heavy. Watermark tidak tembus.</p>
            </CardContent>
          </Card>

          <Card className="pm-panel pm-kpi-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">KPI Card</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">156</div>
              <p className="text-xs text-muted-foreground mt-1">Hover untuk edge glow</p>
            </CardContent>
          </Card>

          <Card className="pm-glass">
            <CardHeader>
              <CardTitle>Glass Panel</CardTitle>
              <CardDescription>pm-glass: backdrop-blur 12px</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Untuk sidebar, topbar, elemen overlay.</p>
            </CardContent>
          </Card>

          <div className="pm-panel-elevated rounded-lg p-6">
            <h3 className="font-semibold mb-1">Elevated Panel</h3>
            <p className="text-sm text-muted-foreground">pm-panel-elevated: 99% opacity untuk modal/dialog.</p>
          </div>
        </div>
      </Section>

      {/* 5. PILLS / BADGES */}
      <Section icon={BadgeIcon} title="Pills & Badges" description="Status indicators dengan warna semantik">
        <Card className="pm-panel">
          <CardContent className="space-y-4 py-6">
            <div className="flex flex-wrap gap-3">
              <span className="pm-pill pm-pill--success">Success</span>
              <span className="pm-pill pm-pill--warning">Warning</span>
              <span className="pm-pill pm-pill--danger">Danger</span>
              <span className="pm-pill pm-pill--info">Info</span>
              <span className="pm-pill pm-pill--neutral">Neutral</span>
            </div>
            <div className="flex flex-wrap gap-3 pt-3 border-t border-border">
              <span className="badge-soft badge-soft-emerald">On Track</span>
              <span className="badge-soft badge-soft-amber">Behind</span>
              <span className="badge-soft badge-soft-red">Critical</span>
              <span className="badge-soft badge-soft-blue">Active</span>
              <span className="badge-soft badge-soft-gray">Archived</span>
            </div>
          </CardContent>
        </Card>
      </Section>

      {/* 6. INPUTS */}
      <Section icon={FormInput} title="Form Inputs" description="Text, select, textarea dengan state konsisten">
        <Card className="pm-panel">
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 py-6">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Text input</label>
              <input type="text" placeholder="Cari ID, WBS, atau nama task..." className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Select</label>
              <select className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
                <option>Baseline</option>
                <option>Capacity</option>
                <option>Weighted</option>
              </select>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-medium">Textarea</label>
              <textarea rows={3} placeholder="Catatan proyek..." className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </CardContent>
        </Card>
      </Section>

      {/* 7. ACCENT UTILITIES */}
      <Section icon={Layers} title="Accent Utilities" description="Card accent untuk semantic coloring">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card-accent card-accent-blue p-4">
            <div className="metric-label">Blue Accent</div>
            <div className="metric-lg text-2xl mt-1 text-blue-700">RAB</div>
          </div>
          <div className="card-accent card-accent-amber p-4">
            <div className="metric-label">Amber Accent</div>
            <div className="metric-lg text-2xl mt-1 text-amber-700">RAP</div>
          </div>
          <div className="card-accent card-accent-emerald p-4">
            <div className="metric-label">Emerald Accent</div>
            <div className="metric-lg text-2xl mt-1 text-emerald-700">LAP</div>
          </div>
        </div>
      </Section>

      {/* 8. SPACING & RADIUS */}
      <Section icon={Layers} title="Spacing & Radius" description="Konsistensi padding, gap, dan corner radius">
        <Card className="pm-panel">
          <CardContent className="py-6 space-y-4">
            <div className="flex items-end gap-3">
              {[1, 2, 3, 4, 6, 8, 12].map((s) => (
                <div key={s} className="flex flex-col items-center gap-1">
                  <div className={`w-8 bg-emerald-500/30 rounded`} style={{ height: `${s * 4}px` }} />
                  <span className="text-[10px] text-muted-foreground">{s}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-3 pt-3 border-t border-border">
              <div className="h-12 w-12 rounded-sm bg-muted" />
              <div className="h-12 w-12 rounded-md bg-muted" />
              <div className="h-12 w-12 rounded-lg bg-muted" />
              <div className="h-12 w-12 rounded-xl bg-muted" />
              <div className="h-12 w-12 rounded-full bg-muted" />
            </div>
          </CardContent>
        </Card>
      </Section>

      {/* FOOTER */}
      <footer className="pt-8 border-t border-border text-center">
        <p className="text-xs text-muted-foreground">
          ProManage Design System v40T -- Tier-1 Enterprise Visual Language
        </p>
      </footer>
    </div>
  );
}

/* ============ Sub-components ============ */

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: any;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 mt-0.5">
          <Icon className="h-4 w-4 text-emerald-500" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function ColorSwatch({ label, varName }: { label: string; varName: string }) {
  return (
    <div className="pm-panel rounded-lg p-3">
      <div
        className="h-12 w-full rounded-md border border-border mb-2"
        style={{ background: `var(${varName})` }}
      />
      <p className="text-xs font-medium truncate">{label}</p>
      <p className="text-[10px] text-muted-foreground font-mono truncate">{varName}</p>
    </div>
  );
}
