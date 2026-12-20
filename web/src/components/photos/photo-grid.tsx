import { Dialog } from '@base-ui/react/dialog';
import { CloudUploadIcon, ImageOffIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button, IconButton } from '@/components/ui/button';
import { confirm } from '@/components/ui/confirm';
import type { Photo } from '@/lib/db';
import { photosRepo, usePhotosByDate, usePhotoUrl } from '@/lib/photos';

/** A day's photos; tap one to see it whole or delete it. Nothing while there are none. */
export function PhotoGrid({ date }: { date: string }) {
  const photos = usePhotosByDate(date);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!photos?.length) return null;
  const open = photos.findIndex((p) => p.id === openId);

  return (
    <>
      <ul aria-label="Photos" className="grid grid-cols-3 gap-2">
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <Thumbnail
              photo={photo}
              label={`Photo ${i + 1} of ${photos.length}`}
              onOpen={() => setOpenId(photo.id)}
            />
          </li>
        ))}
      </ul>
      {open >= 0 && (
        <PhotoViewer
          key={photos[open].id}
          photo={photos[open]}
          label={`Photo ${open + 1} of ${photos.length}`}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

type PhotoProps = { photo: Photo; label: string };

function Thumbnail({ photo, label, onOpen }: PhotoProps & { onOpen: () => void }) {
  const { url, failed } = usePhotoUrl(photo.id);
  const waiting = photo.status === 'pending';
  return (
    <button
      type="button"
      aria-label={waiting ? `${label}, waiting to upload` : label}
      onClick={onOpen}
      className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-element"
    >
      {url && <img src={url} alt="" className="size-full object-cover" />}
      {failed && <ImageOffIcon aria-hidden className="size-6 text-ink-3" />}
      {waiting && (
        <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/60 p-1 text-white">
          <CloudUploadIcon aria-hidden className="size-3.5" />
        </span>
      )}
    </button>
  );
}

function PhotoViewer({ photo, label, onClose }: PhotoProps & { onClose: () => void }) {
  const { url, failed, retry } = usePhotoUrl(photo.id);

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete photo?',
      body: 'It will be removed from your journal on every device. The original in your photo library stays.',
      action: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await photosRepo.remove(photo.id);
      onClose();
    } catch {
      toast.error('Couldn’t delete the photo. Try again.');
    }
  };

  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup className="fixed inset-0 z-40 flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white">
          <div className="flex items-center justify-between p-2">
            <IconButton
              icon={XIcon}
              label="Close"
              className="text-white enabled:hover:bg-white/15"
              onClick={onClose}
            />
            <Dialog.Title className="text-sm">{label}</Dialog.Title>
            <IconButton
              icon={Trash2Icon}
              label="Delete photo"
              className="text-white enabled:hover:bg-white/15"
              onClick={() => void remove()}
            />
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {url && <img src={url} alt={label} className="max-h-full max-w-full object-contain" />}
            {failed && (
              <div role="status" className="flex flex-col items-center gap-3 p-6 text-center">
                <p>Couldn’t load this photo. Check your connection.</p>
                <Button variant="secondary" onClick={retry}>
                  Try again
                </Button>
              </div>
            )}
          </div>
          {photo.status === 'pending' && (
            <p className="p-4 text-center text-sm text-white/80">
              Saved on this device. It will upload when it can.
            </p>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
