import { ImagePlusIcon } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { plural } from '@/lib/format';
import { photosRepo } from '@/lib/photos';

type AddPhotosProps = {
  /** Read when the photos are picked, so the day is right even past the rollover hour. */
  date: () => string;
  children: (button: { icon: typeof ImagePlusIcon; busy: boolean; onClick: () => void }) => ReactNode;
};

/** The photo picker behind an "Add photos" button. Phones offer the camera and the library. */
export function AddPhotos({ date, children }: AddPhotosProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const add = async (files: File[]) => {
    if (files.length === 0) return;
    setBusy(true);
    const day = date();
    let failed = 0;
    // One at a time: full-size photos take a lot of memory to decode.
    for (const file of files) {
      try {
        await photosRepo.add(file, day);
      } catch (err) {
        console.warn('Adding a photo failed', err);
        failed += 1;
      }
    }
    setBusy(false);
    if (failed > 0) {
      toast.error(
        `Couldn’t add ${plural(failed, 'photo')}. The format may not be supported, or this device may be out of space.`,
      );
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          // So picking the same photo again still counts as a change.
          e.target.value = '';
          void add(files);
        }}
      />
      {children({ icon: ImagePlusIcon, busy, onClick: () => input.current?.click() })}
    </>
  );
}
