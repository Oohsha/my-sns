'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';

export default function PostForm({ onCreated }: { onCreated: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; message: string }>();

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    queueMicrotask(() => setPreview(url));
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function clearFile() {
    if (input.current) input.current.value = '';
    setFile(null);
    setPreview(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const content = String(body.get('content') || '').trim();
    if (!file && !content) {
      setNotice({ error: true, message: '내용이나 이미지를 추가해주세요.' });
      return;
    }
    body.set('content', content);
    if (!file) body.delete('image');

    setBusy(true);
    setNotice(undefined);
    try {
      await api('/posts', { method: 'POST', body });
      form.reset();
      clearFile();
      setNotice({ error: false, message: '게시했습니다.' });
      onCreated();
    } catch (error) {
      setNotice({ error: true, message: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={submit} aria-label="게시글 작성">
      <textarea name="content" aria-label="게시글 내용" className="field" rows={3} maxLength={4000} placeholder="무슨 생각을 하고 있나요?" />
      {preview && <div className="row">
        <Image className="preview" src={preview} alt="첨부 이미지 미리보기" width={150} height={150} unoptimized />
        <button className="secondary small" type="button" onClick={clearFile} disabled={busy}>이미지 제거</button>
      </div>}
      <div className="row split">
        <input ref={input} className="file" type="file" name="image" aria-label="이미지 첨부" accept="image/jpeg,image/png,image/webp" disabled={busy}
          onChange={(event) => {
            const selected = event.target.files?.[0];
            if (selected && selected.size > 4_000_000) {
              clearFile();
              setNotice({ error: true, message: '4MB 이하의 이미지를 선택해주세요.' });
            } else {
              setFile(selected ?? null);
              setPreview(undefined);
              setNotice(undefined);
            }
          }} />
        <button className="primary" type="submit" disabled={busy}>{busy ? '게시 중…' : '게시'}</button>
      </div>
      {notice && <p className={notice.error ? 'error small' : 'subtle small'} role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
    </form>
  );
}
