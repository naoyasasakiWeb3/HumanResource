import { validateModel } from '../model/traceability';

const LAYERS = [
  { id: 'R', name: 'Requirements', desc: '最上位要求 R0 と制約 C1 非強制性・C2 低遅延・C3 自己修復性', tab: 'trace' },
  { id: 'F', name: 'Functional', desc: '意味づけ / 摩擦低減 / 高速フィードバック / 心理的ダンパー', tab: 'trace' },
  { id: 'L', name: 'Logical', desc: '情報・目的系 / 業務プロセス系 / 権限・リソース系 / 評価・承認系 と N² インターフェース', tab: 'matrix' },
  { id: 'P', name: 'Physical', desc: 'MVP 施策・従来型施策・アンチパターンのカタログ（選択してシミュレーション）', tab: 'sim' },
];

export function OverviewView({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const issues = validateModel();
  return (
    <div className="overview">
      <section className="card">
        <h2>制御構造：人は「プラント」ではない</h2>
        <p className="lead">
          人の心理状態（10の能動シーン S1〜S10）は外部から直接書き換えられない内部状態量 <b>x</b>。システムが設計・操作するのは、人を取り巻く
          <b> 操作量 u1〜u5</b>（情報・摩擦・裁量・フィードバック・関係性）であり、それを具体化するのが P 層の施策。
        </p>
        <svg viewBox="0 0 1000 250" width="100%" className="block-diagram">
          <defs>
            <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#445" />
            </marker>
          </defs>
          {[
            { x: 20, label: 'P 施策', sub: 'テンプレ・実験枠・評価…', cls: 'b-p' },
            { x: 215, label: 'u 操作量', sub: 'u1〜u5 ＋ L×L整合', cls: 'b-u' },
            { x: 410, label: 'x 内部状態', sub: '10の能動シーン S1〜S10', cls: 'b-x' },
            { x: 640, label: 'y 能動行動', sub: '違和感→小さく試す', cls: 'b-y' },
          ].map((b) => (
            <g key={b.label}>
              <rect x={b.x} y={60} width={b.x === 410 ? 200 : 165} height={70} rx={8} className={b.cls} />
              <text x={b.x + (b.x === 410 ? 100 : 82)} y={90} textAnchor="middle" className="b-label">
                {b.label}
              </text>
              <text x={b.x + (b.x === 410 ? 100 : 82)} y={112} textAnchor="middle" className="b-sub">
                {b.sub}
              </text>
            </g>
          ))}
          <rect x={835} y={60} width={150} height={70} rx={8} className="b-fb" />
          <text x={910} y={90} textAnchor="middle" className="b-label">
            フィードバック
          </text>
          <text x={910} y={112} textAnchor="middle" className="b-sub">
            遅延 τ（C2）
          </text>
          <line x1={185} y1={95} x2={213} y2={95} stroke="#445" strokeWidth={2} markerEnd="url(#ah)" />
          <line x1={380} y1={95} x2={408} y2={95} stroke="#445" strokeWidth={2} markerEnd="url(#ah)" />
          <line x1={610} y1={95} x2={638} y2={95} stroke="#445" strokeWidth={2} markerEnd="url(#ah)" />
          <line x1={805} y1={95} x2={833} y2={95} stroke="#445" strokeWidth={2} markerEnd="url(#ah)" />
          <path d="M910,130 L910,200 L510,200 L510,132" fill="none" stroke="#2f6fdb" strokeWidth={2} markerEnd="url(#ah)" />
          <text x={710} y={220} textAnchor="middle" className="b-sub">
            持続ループ（R1 有能感・R3 貢献）：行動の結果が x を強化する
          </text>
          <path d="M722,60 L722,25 L297,25 L297,58" fill="none" stroke="#d64545" strokeWidth={1.5} strokeDasharray="5 4" markerEnd="url(#ah)" />
          <text x={510} y={18} textAnchor="middle" className="b-sub">
            外乱：回数KPI・ノルマ化 → 形骸化（グッドハート）→ C3 自己修復で補正
          </text>
        </svg>
      </section>

      <section className="grid4">
        {LAYERS.map((l) => (
          <button key={l.id} className="card layer-card" onClick={() => onNavigate(l.tab)}>
            <div className={`layer-badge layer-${l.id}`}>{l.id}</div>
            <div>
              <h3>{l.name}</h3>
              <p>{l.desc}</p>
            </div>
          </button>
        ))}
      </section>

      <section className="card">
        <h2>ゴールデンルート：点火 → 増幅 → 持続のハンドオーバー</h2>
        <ol className="route">
          <li>
            <b>点火（u1 × u2）</b>：日常のムダや顧客の不満を業務ツール内で可視化し、3行メモで即座に試せる → <b>S1 違和感の解消</b>が発火
          </li>
          <li>
            <b>増幅（u3）</b>：「週2時間・事前承認不要」のガードレール付き実験枠 → <b>S8 自律・創造</b>へエネルギーが移る
          </li>
          <li>
            <b>持続（u4 × u5）</b>：実行直後に「工数が減った」「同僚から感謝された」が返る → <b>S7 有能感</b>と<b>S9 貢献</b>の自己強化ループ
          </li>
        </ol>
        <p className="muted">
          講話・社内報が失敗するのは u1 だけを単発入力し、u2・u3・u4 がゼロのまま放置されるため。点火しても持続へハンドオーバーできず熱散逸する（シミュレーションタブの「講話・社内報・表彰型」で確認できます）。
        </p>
      </section>

      <section className="card">
        <h2>モデル整合性チェック</h2>
        {issues.length === 0 ? (
          <p className="ok-text">✓ 全要求が機能で満たされ、全機能が論理サブシステムと操作量に割り当てられ、全論理サブシステムに MVP 施策があり、N² の6ペアと因果ループの極性も整合しています。</p>
        ) : (
          <ul>
            {issues.map((i) => (
              <li key={i.message} className={i.severity === 'error' ? 'ng-text' : 'warn-text'}>
                {i.message}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
