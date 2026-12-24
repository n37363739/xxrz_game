import { useState, type ReactNode } from 'react';
import type { InventoryItem } from '../types/game';
import { ItemIcon } from './ItemIcon';

const pageSize = 30;
type Props = {
  items: InventoryItem[];
  equipped: Set<string>;
  onInsert?: (item: InventoryItem) => void;
  reserved?: (item: InventoryItem) => number;
  children?: (item: InventoryItem) => ReactNode;
};

export function InventoryGrid({ items, equipped, onInsert, reserved, children }: Props) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('default');
  const [page, setPage] = useState(0);
  const [uid, setUid] = useState('');
  const matches = items.filter(i => i.name.toLowerCase().includes(query.trim().toLowerCase()));
  if (sort === 'value') matches.sort((a,b) => b.synthValue - a.synthValue);
  if (sort === 'kind') matches.sort((a,b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'zh'));
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = matches.slice(current * pageSize, (current + 1) * pageSize);
  const selected = visible.find(i => i.uid === uid) ?? visible[0];
  return <>
    <div className="pack">
      <div className="pack-tools">
        <input type="search" aria-label="搜索物品" placeholder="搜索物品" value={query}
          onChange={e => { setQuery(e.target.value); setPage(0); }} />
        <select aria-label="整理背包" value={sort} onChange={e => { setSort(e.target.value); setPage(0); }}>
          <option value="default">默认顺序</option>
          <option value="kind">按类别整理</option>
          <option value="value">合成价值从高到低</option>
        </select>
        <span>{matches.length} 格</span>
      </div>
      <div className="pack-cells">
        {visible.map(item => {
          const held = reserved?.(item) ?? 0;
          const level = item.plusLevel || item.enhanceLevel || 0;
          const worn = equipped.has(item.uid);
          const label = [item.name, level && '+' + level, '数量 ' + item.count,
            '合成价值 ' + item.synthValue, worn && '已穿戴', held && '已放入 ' + held].filter(Boolean).join(' · ');
          return <button type="button" key={item.uid} title={label} aria-label={label}
            aria-pressed={onInsert ? !!held : selected.uid === item.uid}
            className={'pack-cell quality-' + item.rarity}
            disabled={held >= item.count}
            onClick={() => { setUid(item.uid); onInsert?.(item); }}>
            <ItemIcon item={item} size={40} />
            {worn && <em>装</em>}
            {held > 0 && <em>入{held}</em>}
            {level > 0 && <b>+{level}</b>}
            {item.count > 1 && <small>{item.count - held}</small>}
          </button>;
        })}
        {visible.length > 0 && Array.from({length: pageSize - visible.length}, (_, i) =>
          <span aria-hidden="true" className="pack-blank" key={i} />)}
      </div>
      {!selected && <p role="status">{query ? '未找到匹配物品' : '暂无物品'}</p>}
      <div className="pack-pages">
        <button type="button" disabled={!current} onClick={() => setPage(current - 1)}>上一页</button>
        <span>{current + 1} / {pages}</span>
        <button type="button" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>下一页</button>
      </div>
    </div>
    {selected && children?.(selected)}
  </>;
}
