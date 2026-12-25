import { useEffect, useState } from 'react'
import type { RoomPlan } from '@/lib/room'
import { loadRoomPicture } from '@/lib/view3d/room-photo'

/** Whether the photos on the floor, the walls and the ceiling are loaded, so none is ever seen black. */
export function useRoomPictures(room: Pick<RoomPlan, 'floorImage' | 'wallImage' | 'ceilingImage'>): boolean {
  const { floorImage, wallImage, ceilingImage } = room
  const [done, setDone] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => {
    let off = false
    const urls = [floorImage, wallImage, ceilingImage].filter((url): url is string => !!url)
    void Promise.all(urls.map(loadRoomPicture)).then(() => {
      if (!off) setDone(new Set(urls))
    })
    return () => {
      off = true
    }
  }, [floorImage, wallImage, ceilingImage])
  return [floorImage, wallImage, ceilingImage].every((url) => !url || done.has(url))
}
