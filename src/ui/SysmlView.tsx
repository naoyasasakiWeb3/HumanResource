import { useMemo, useState } from 'react';
import { toSysML } from '../export/sysml';

export function SysmlView() {
  const text = useMemo(toSysML, []);
  const [copied, setCopied] = useState(false);

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hr-activation.sysml';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card">
      <div className="loop-toolbar">
        <h3>SysML v2 テキスト記法</h3>
        <span className="muted small">同じモデルから生成。SysML v2 対応ツール（Pilot Implementation など）への取り込みの出発点として使えます。</span>
        <button
          onClick={() => {
            void navigator.clipboard.writeText(text);
            setCopied(true);
          }}
        >
          {copied ? 'コピーしました' : 'コピー'}
        </button>
        <button onClick={download}>ダウンロード</button>
      </div>
      <pre className="sysml">{text}</pre>
    </div>
  );
}
