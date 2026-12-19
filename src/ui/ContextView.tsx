import { useRef, useState } from 'react';
import { contextProgress } from '../model/context';
import { ctxObjects, scenesOfObject, workScenes, zoneLabel, type WorkSceneId } from '../model/contextObjects';
import { targetStates } from '../model/scope';
import { ChecklistSection } from './ContextChecklist';
import { MatrixSection, ObjectMapSection, SceneSection, VariableSection } from './ContextMap';

export function ContextView() {
  const [selObj, setSelObj] = useState<string | null>('boss');
  const [sceneId, setSceneId] = useState<WorkSceneId>('W1');
  const sceneRef = useRef<HTMLDivElement>(null);

  const selectScene = (s: WorkSceneId) => {
    setSceneId(s);
    sceneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const ranked = ctxObjects
    .filter((o) => o.id !== 'member')
    .map((o) => ({ o, n: scenesOfObject(o.id).length }))
    .sort((a, b) => b.n - a.n);
  const top = ranked.slice(0, 5);
  const designObjs = ctxObjects.filter((o) => o.zone === 'design');

  return (
    <div className="context-view">
      <section className="card">
        <h2>コンテキスト：設計対象の周囲にいる、考慮すべきオブジェクト</h2>
        <p className="lead">
          システムを設計する前に、設計対象の周囲に何がいて、どの場面でどう関わるかを整理する。周囲のオブジェクトは、人・役割だけでなく、場・道具・情報・制度・場所を含む。それぞれが、モデルのどの変数を運んでいるかまで紐づける。
        </p>
        <div className="progress-row">
          {targetStates.map((t) => (
            <span key={t.id} className={`prog ${contextProgress[t.id]}`} title={t.name}>
              <b>{t.id}</b> {contextProgress[t.id] === 'done' ? 'T1 に関わる場面から詳細化済み' : '場面とオブジェクトは共通。注釈は未着手'}
            </span>
          ))}
        </div>
        <p className="ctx-banner">
          <b>暫定（OI-4）：</b>この内容は、先に周囲から洗い出した版。「要求の分解」の各葉から、アプローチ・達成手段を経て、必要なコンテキストを導き直す予定。導き直したあと、どの葉からも要求されないものは削除候補、必要なのに載っていないものは追加候補にする。
        </p>
        <p className="muted small">
          オブジェクト {ctxObjects.length} 件・業務場面 {workScenes.length} 件。オブジェクトと場面は T に共通で、T ごとの関わりを後から注釈する。いまは T1 との関係を、全場面で示している。
        </p>
      </section>

      <ObjectMapSection step={1} selObj={selObj} onSelectObject={setSelObj} onSelectScene={selectScene} />

      <div ref={sceneRef}>
        <SceneSection step={2} sceneId={sceneId} onSelectScene={setSceneId} selObj={selObj} onSelectObject={setSelObj} />
      </div>

      <MatrixSection step={3} selObj={selObj} onSelectObject={setSelObj} onSelectScene={selectScene} />

      <VariableSection step={4} selObj={selObj} onSelectObject={setSelObj} onSelectScene={selectScene} />

      <ChecklistSection step={5} onSelectObject={setSelObj} />

      <section className="card">
        <div className="sec-head">
          <div className="step">6</div>
          <div>
            <h2>見えてきたこと、次の進め方</h2>
          </div>
        </div>
        <ul className="insights">
          <li>
            <b>最も多くの場面に登場するのは、{top.map(({ o, n }) => `${o.short}（${n}）`).join('、')}。</b>
            構成員を除いて数えた結果。これらは設計の影響が広いので、振る舞いや運用の設計を優先して考える対象になる。特に、上長は所与の人でありながら、対話の型や介入の範囲を設計で変えられる「調整可能な隣接」に当たる。
          </li>
          <li>
            <b>設計対象のオブジェクト（{designObjs.map((o) => o.short).join('、')}）は、すべて既存のものと接続して初めて働く。</b>
            それぞれが現れる場面（{designObjs.map((o) => `${o.short}: ${scenesOfObject(o.id).join('・')}`).join('／')}）で、どの既存オブジェクトとやりとりするかが、導入の前提になる。
          </li>
          <li>
            <b>T1 は、T2 と T5 に依存する。</b>
            W3・W4（宣言する・試す）で課題オーナーや承認が整っていないと、W1・W2 で見えた課題は行動に変わらず、無力感になる。W7・W8（失敗・評価）で課題を見せることが罰や評価に使われると、W1〜W2 の課題は隠される。
          </li>
          <li>
            <b>所与は {ctxObjects.filter((o) => o.zone === 'given').map((o) => o.short).join('、')}。</b>
            設計はこれに合わせるしかない。とくに組織文化は変えにくいが、{zoneLabel.design.name}の宣言・実験枠・ガードレールを通して、少しずつ変えていく対象でもある。
          </li>
        </ul>
        <p className="muted small">
          ※ 次のステップ：T2〜T8 に関わる場面・やりとりへの注釈 → 組織ごとの調査項目（各オブジェクトの値の置き方）の整理 → システム設計（機能・論理構造）への展開。T6・T7・T8 のコンテキストは未着手。
        </p>
      </section>
    </div>
  );
}
