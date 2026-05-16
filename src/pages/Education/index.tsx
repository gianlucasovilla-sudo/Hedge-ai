/**
 * Education — Layer educativo contestuale in italiano
 *
 * Spiega al cliente PMI tutto ciò che serve per capire il rischio commodity
 * e prendere decisioni consapevoli. Tono chiaro, pratico, non accademico.
 */

import React, { useState } from 'react';
import { BookOpen, TrendingDown, TrendingUp, Shield, DollarSign,
         BarChart2, ArrowRight, ChevronDown, ChevronUp, Lightbulb } from 'lucide-react';
import { useExposureStore }  from '../../store/useExposureStore';
import { useClientStore }    from '../../store/useClientStore';
import { useStrategyStore }  from '../../store/useStrategyStore';

interface Section {
  id: string;
  icon: React.ElementType;
  title: string;
  tag: string;
  color: string;
  content: React.ReactNode;
}

const Chip: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = 'var(--accent)' }) => (
  <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700,
    background: `${color}18`, color, border: `1px solid ${color}33`, letterSpacing: '0.04em', marginRight: 4 }}>
    {children}
  </span>
);

const InfoBox: React.FC<{ type?: 'info' | 'warn' | 'tip'; children: React.ReactNode }> = ({ type = 'tip', children }) => {
  const cfg = {
    info: { color: 'var(--info)',    bg: 'rgba(77,166,255,0.06)',  icon: '💡' },
    warn: { color: 'var(--warning)', bg: 'rgba(255,176,32,0.06)',  icon: '⚠️' },
    tip:  { color: 'var(--accent)',  bg: 'rgba(168,255,0,0.05)',   icon: '✅' },
  }[type];
  return (
    <div style={{ background: cfg.bg, border: `1px solid ${cfg.color}22`, borderRadius: 8,
      padding: '12px 14px', marginTop: 12, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
      {cfg.icon} {children}
    </div>
  );
};

const CompareBox: React.FC<{
  leftLabel: string; leftColor: string; leftItems: string[];
  rightLabel: string; rightColor: string; rightItems: string[];
}> = ({ leftLabel, leftColor, leftItems, rightLabel, rightColor, rightItems }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
    {[{ label: leftLabel, color: leftColor, items: leftItems }, { label: rightLabel, color: rightColor, items: rightItems }].map(({ label, color, items }) => (
      <div key={label} style={{ padding: '12px 14px', background: 'rgba(0,0,0,0.2)', borderRadius: 8, border: `1px solid ${color}30` }}>
        <div style={{ fontSize: 11, fontWeight: 700, color, marginBottom: 8 }}>{label}</div>
        {items.map((item, i) => (
          <div key={i} style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4, display: 'flex', gap: 6 }}>
            <span style={{ color, flexShrink: 0 }}>•</span>{item}
          </div>
        ))}
      </div>
    ))}
  </div>
);

export const Education: React.FC = () => {
  const activeClientId = useClientStore((s) => s.activeClientId);
  const exposures      = useExposureStore((s) => s.getExposures(activeClientId));
  const activeStrategy = useStrategyStore((s) => s.activeStrategy);
  const [open, setOpen] = useState<string>('rischio');

  const primaryCommodity = exposures[0]?.commodity ?? 'materia prima';
  const stratName        = activeStrategy?.strategyName ?? 'la strategia consigliata';

  const SECTIONS: Section[] = [
    {
      id: 'rischio', icon: TrendingDown, tag: 'FONDAMENTALI', color: 'var(--danger)',
      title: 'Cos\'è il rischio commodity e perché ti riguarda',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p>Il rischio commodity è la possibilità che il prezzo di una materia prima — come <strong style={{ color: 'var(--text-primary)' }}>{primaryCommodity}</strong> — si muova in modo inaspettato, comprimendo i tuoi margini o aumentando i costi.</p>
          <p style={{ marginTop: 10 }}>Se compri materie prime per produrre, il tuo rischio principale è che il prezzo <strong style={{ color: 'var(--danger)' }}>salga</strong>: paghi di più, ma non puoi sempre scaricare il costo sul cliente finale.</p>
          <p style={{ marginTop: 10 }}>Se vendi materie prime o prodotti derivati, il tuo rischio principale è che il prezzo <strong style={{ color: 'var(--danger)' }}>scenda</strong>: incassi meno, ma i costi fissi rimangono.</p>
          <InfoBox type="warn">
            <strong>Esempio pratico:</strong> Produci pasta. Il grano duro costa oggi 280 €/ton. Se sale a 360 €/ton in 3 mesi, il tuo costo di produzione cresce di ~28%. Se il contratto con la GDO è a prezzo fisso, quella differenza la paghi tu.
          </InfoBox>
          <InfoBox type="info">
            Il rischio non è "fare trading": è <strong>gestire l'incertezza operativa</strong>. Anche una piccola protezione può fare la differenza tra un anno profittevole e una crisi di liquidità.
          </InfoBox>
        </div>
      ),
    },
    {
      id: 'esposizione', icon: BarChart2, tag: 'CONCETTI BASE', color: 'var(--warning)',
      title: 'Cosa significa essere "esposto"',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p>Sei <strong style={{ color: 'var(--warning)' }}>esposto</strong> quando una variazione del prezzo di mercato impatta direttamente il tuo P&L senza che tu possa controllarla.</p>
          <p style={{ marginTop: 10 }}>L'esposizione si misura in tre dimensioni:</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
            {[
              { label: 'Nozionale', desc: 'Quanto vale totale la tua esposizione (es. 5.000 ton × 280 €/ton = 1,4M€)' },
              { label: 'Orizzonte', desc: 'Per quanto tempo sei esposto (es. i prossimi 6 mesi di acquisti)' },
              { label: 'Direzione', desc: 'Ti fa male se il prezzo sale (acquirente) o se scende (venditore)' },
            ].map(({ label, desc }) => (
              <div key={label} style={{ padding: '8px 12px', background: 'rgba(255,176,32,0.04)', borderRadius: 7, borderLeft: '3px solid var(--warning)' }}>
                <span style={{ fontWeight: 700, color: 'var(--warning)' }}>{label}: </span>
                <span>{desc}</span>
              </div>
            ))}
          </div>
          <InfoBox type="tip">
            La piattaforma calcola automaticamente il tuo nozionale a rischio dalla sezione "Esposizioni" e lo usa per dimensionare correttamente la copertura.
          </InfoBox>
        </div>
      ),
    },
    {
      id: 'hedged', icon: Shield, tag: 'CONCETTI BASE', color: 'var(--accent)',
      title: 'Hedged vs Unhedged: la differenza in concreto',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p><strong style={{ color: 'var(--accent)' }}>Hedged</strong> significa che hai messo in piedi uno strumento finanziario che compensa (in tutto o in parte) le perdite sul mercato fisico quando il prezzo si muove contro di te.</p>
          <p style={{ marginTop: 10 }}><strong style={{ color: 'var(--danger)' }}>Unhedged</strong> significa che sei esposto al 100% alle variazioni di prezzo, nel bene e nel male.</p>
          <CompareBox
            leftLabel="✅ CON COPERTURA" leftColor="var(--accent)"
            leftItems={['Margine operativo più stabile e prevedibile', 'Budget annuale rispettato anche con volatilità alta', 'Puoi fare offerte a prezzo fisso ai clienti', 'Meno stress nelle fasi di mercato instabile']}
            rightLabel="⚠️ SENZA COPERTURA" rightColor="var(--danger)"
            rightItems={['Il margine dipende interamente dal mercato', 'In anni di alta volatilità, perdite impreviste', 'Difficile pianificare investimenti e cash flow', 'Rischio di violazione di covenant bancari']}
          />
          <InfoBox type="warn">
            Non coprirsi non è neutro: è una scelta di rischio attiva. Se il mercato si muove del 20% contro di te, la perdita è reale e immediata.
          </InfoBox>
        </div>
      ),
    },
    {
      id: 'strumenti', icon: DollarSign, tag: 'STRUMENTI', color: 'var(--info)',
      title: 'Gli strumenti di copertura disponibili',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          {[
            { name: 'Futures Short', emoji: '⚡', pros: 'Costo minimo (solo margine), protezione quasi totale', cons: 'Nessun upside, margin call giornaliere', best: 'Quando vuoi certezza assoluta sul prezzo di uscita' },
            { name: 'Protective Put', emoji: '🛡️', pros: 'Sei protetto sotto lo strike, ma partecipi ai rialzi', cons: 'Costo del premio (2–5% del nozionale)', best: 'Quando vuoi protezione col floor ma tenere upside' },
            { name: 'Zero-Cost Collar', emoji: '🎯', pros: 'Costo quasi zero (put + call si compensano)', cons: 'Guadagno limitato sopra il cap', best: 'Budget hedging limitato, protezione bilanciata' },
            { name: 'Partial Hedge 50%', emoji: '⚖️', pros: 'Meno costo, meno margine, flessibile', cons: 'Protezione parziale: perdita residua possibile', best: 'Volatilità media, mercato difficile da leggere' },
            { name: 'Forward / Swap OTC', emoji: '📋', pros: 'Semplicità totale, nessun margine giornaliero', cons: 'Nessun upside, richiede accordo ISDA con la banca', best: 'PMI che vogliono semplicità operativa massima' },
          ].map(({ name, emoji, pros, cons, best }) => (
            <div key={name} style={{ marginBottom: 12, padding: '12px 14px', background: 'rgba(0,0,0,0.2)',
              borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>{emoji} {name}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 6 }}>
                <div style={{ fontSize: 11 }}><span style={{ color: 'var(--accent)' }}>✓ </span>{pros}</div>
                <div style={{ fontSize: 11 }}><span style={{ color: 'var(--danger)' }}>✗ </span>{cons}</div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--info)' }}>💡 Usalo quando: {best}</div>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'kpi', icon: BarChart2, tag: 'LEGGERE I DATI', color: '#c084fc',
      title: 'Come leggere i KPI della piattaforma',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          {[
            { label: 'Notional', desc: 'Il valore totale in euro della tua esposizione (quantità × prezzo). È la base su cui calcolare quanto ti costa un movimento del mercato.' },
            { label: 'Hedge Ratio', desc: 'La percentuale del nozionale che stai coprendo. 80% = copri l\'80% del rischio, rimane 20% scoperto.' },
            { label: 'VaR (Value at Risk)', desc: 'La perdita massima probabile in un giorno/mese con confidenza al 95%. Non è la perdita massima possibile, ma quella più frequente in scenari avversi.' },
            { label: 'Hedge Cost (bps)', desc: 'Il costo della copertura espresso in basis points (1 bp = 0.01%). 50 bps = 0.5% del nozionale. Più basso è meglio.' },
            { label: 'Downside Protection', desc: 'La percentuale di perdita che la copertura è in grado di compensare in uno scenario di ribasso del 20%.' },
            { label: 'Upside Retention', desc: 'Quanta parte del guadagno (se il prezzo si muove a tuo favore) riesci a mantenere anche con la copertura attiva.' },
            { label: 'Efficiency Score', desc: 'Punteggio composito (0–100) che bilancia protezione, costo, liquidità e semplicità. È il voto complessivo della strategia.' },
          ].map(({ label, desc }) => (
            <div key={label} style={{ marginBottom: 10, padding: '10px 14px', background: 'rgba(0,0,0,0.15)', borderRadius: 7, borderLeft: '3px solid #c084fc' }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{label}: </span>{desc}
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'strategia', icon: TrendingUp, tag: 'STRATEGIA', color: 'var(--live-green)',
      title: `Perché il motore ti consiglia ${stratName}`,
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p>Il motore AI di Hedge AI non usa intuizioni: usa un algoritmo di scoring che valuta ogni strategia su 6 dimensioni specifiche per il tuo profilo.</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
            {[
              { label: 'Protezione downside', pct: '35%', desc: 'Quanto protegge dal movimento avverso' },
              { label: 'Costo dell\'hedge', pct: '20%', desc: 'Premio + margini rispetto al nozionale' },
              { label: 'Liquidità richiesta', pct: '15%', desc: 'Impatto sul cash flow e i margini' },
              { label: 'Upside retention', pct: '15%', desc: 'Quanto upside mantenuto' },
              { label: 'Semplicità operativa', pct: '10%', desc: 'Facilità di gestione e roll' },
              { label: 'Basis / liquidità', pct: '5%', desc: 'Qualità mercato e rischio basis' },
            ].map(({ label, pct, desc }) => (
              <div key={label} style={{ padding: '10px 12px', background: 'rgba(0,255,136,0.04)', borderRadius: 7, border: '1px solid rgba(0,255,136,0.15)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: 11, color: 'var(--text-primary)' }}>{label}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--live-green)' }}>{pct}</span>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{desc}</div>
              </div>
            ))}
          </div>
          <InfoBox type="tip">
            La strategia raccomandata è quella con il punteggio composito più alto <strong>per il tuo specifico profilo</strong>: nozionale, orizzonte, tolleranza al rischio e budget. Un'altra azienda con profilo diverso potrebbe ricevere una raccomandazione diversa.
          </InfoBox>
        </div>
      ),
    },
    {
      id: 'tradeoff', icon: ArrowRight, tag: 'DECISIONE', color: 'var(--warning)',
      title: 'Il trade-off protezione vs costo: come scegliere',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p>Non esiste la strategia perfetta. Ogni copertura è un compromesso tra quanto vuoi proteggerti e quanto sei disposto a pagare.</p>
          <div style={{ marginTop: 14, padding: '14px', background: 'rgba(0,0,0,0.2)', borderRadius: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>📐 Come orientarti nella scelta:</div>
            {[
              { cond: 'Se i margini sono stretti (< 10%)', rec: '→ Priorità alla protezione massima. Usa Futures o Forward OTC.', color: 'var(--danger)' },
              { cond: 'Se hai liquidità e vuoi flessibilità', rec: '→ Protective Put: costo certo, upside intatto.', color: 'var(--info)' },
              { cond: 'Se il budget di hedging è limitato', rec: '→ Collar zero-cost: protezione con costo quasi zero.', color: 'var(--accent)' },
              { cond: 'Se il mercato è incerto', rec: '→ Partial Hedge 50%: meno impegno, meno rischio.', color: 'var(--warning)' },
              { cond: 'Se vuoi massima semplicità operativa', rec: '→ Forward OTC con la tua banca. Un contratto, un prezzo fisso.', color: '#c084fc' },
            ].map(({ cond, rec, color }) => (
              <div key={cond} style={{ marginBottom: 8, padding: '8px 12px', borderLeft: `3px solid ${color}`, background: `${color}08`, borderRadius: '0 6px 6px 0' }}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 11 }}>{cond}</div>
                <div style={{ color, fontSize: 11, marginTop: 2 }}>{rec}</div>
              </div>
            ))}
          </div>
          <InfoBox type="warn">
            Non coprire mai il 100% del rischio se non hai certezza assoluta dei volumi futuri. Una copertura eccessiva può diventare essa stessa un rischio speculativo.
          </InfoBox>
        </div>
      ),
    },
    {
      id: 'banca', icon: Lightbulb, tag: 'OPERATIVO', color: '#f59e0b',
      title: 'Quando e come coinvolgere la banca',
      content: (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p>La banca o il broker è il <strong>braccio esecutivo</strong>: esegue il contratto, gestisce i margini, fa il pricing. Non è il tuo advisor quotidiano.</p>
          <p style={{ marginTop: 10 }}>Coinvolgi la banca <strong style={{ color: '#f59e0b' }}>solo quando sei già pronto</strong>: con un profilo chiaro, dati aggiornati e una strategia già valutata. Il tempo del sales bancario è prezioso — un cliente preparato ottiene condizioni migliori.</p>
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>📋 Prima di chiamare la banca, verifica di avere:</div>
            {[
              'Nozionale dell\'esposizione (volume × prezzo)',
              'Orizzonte temporale definito (es. 6 mesi)',
              'Strategia scelta (es. Protective Put 5% OTM)',
              'Budget massimo disponibile per premi e margini',
              'Rating / scoring aziendale aggiornato',
              'Eventuale ISDA/EMIR già in essere o da firmare',
            ].map((item, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6, fontSize: 11, color: 'var(--text-secondary)' }}>
                <span style={{ color: 'var(--accent)', flexShrink: 0 }}>✓</span>{item}
              </div>
            ))}
          </div>
          <InfoBox type="tip">
            Il punteggio "Bank Ready" nella piattaforma misura esattamente questa preparazione. Quando raggiungi 85/100, sei pronto per contattare la banca con un dossier completo.
          </InfoBox>
        </div>
      ),
    },
  ];

  return (
    <div className="page">
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BookOpen size={22} color="var(--accent)" />
          <div>
            <h1 className="page-title">Education — Risk Management</h1>
            <p className="page-subtitle">Tutto quello che devi sapere per capire il rischio commodity e le coperture — in italiano, in modo pratico</p>
          </div>
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{SECTIONS.length} sezioni disponibili</span>
      </div>

      {/* Contestuale: se ha esposizioni, mostra banner personalizzato */}
      {exposures.length > 0 && (
        <div style={{ background: 'rgba(168,255,0,0.05)', border: '1px solid rgba(168,255,0,0.2)', borderRadius: 10,
          padding: '12px 16px', marginBottom: 20, fontSize: 12, color: 'var(--text-secondary)',
          display: 'flex', alignItems: 'center', gap: 10 }}>
          <Lightbulb size={14} color="var(--accent)" />
          <span>
            I contenuti di questa sezione sono <strong style={{ color: 'var(--accent)' }}>personalizzati</strong> sulla tua esposizione:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{exposures.map((e) => e.commodity).join(', ')}</strong>.
            {activeStrategy && <> Strategia attiva: <strong style={{ color: 'var(--accent)' }}>{activeStrategy.strategyName}</strong>.</>}
          </span>
        </div>
      )}

      {/* Sections accordion */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          const isOpen = open === section.id;
          return (
            <div key={section.id} style={{ background: 'var(--bg-card)', border: `1px solid ${isOpen ? section.color + '40' : 'var(--border-subtle)'}`,
              borderRadius: 10, overflow: 'hidden', transition: 'border-color 0.2s' }}>
              <button
                onClick={() => setOpen(isOpen ? '' : section.id)}
                style={{ width: '100%', padding: '14px 18px', background: 'none', border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: `${section.color}15`, flexShrink: 0 }}>
                  <Icon size={15} color={section.color} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Chip color={section.color}>{section.tag}</Chip>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 3 }}>{section.title}</div>
                </div>
                {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
              </button>
              {isOpen && (
                <div style={{ padding: '0 18px 18px' }}>
                  <div style={{ height: 1, background: 'var(--border-subtle)', marginBottom: 16 }} />
                  {section.content}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
