import { openDB } from 'idb'
import type { DBSchema, IDBPDatabase } from 'idb'
import type IWorkout from '../models/workout.model.ts'
import type IPhoto from '../models/photo.model.ts'

interface ISchema extends DBSchema {
  workouts: { key: string, value: IWorkout, indexes: { date: string } },
  photos: { key: string, value: IPhoto, indexes: { workoutId: string } }
}

let dbPromise: Promise<IDBPDatabase<ISchema>>|undefined

const db = (): Promise<IDBPDatabase<ISchema>> => {
  dbPromise ??= openDB<ISchema>('crosstrainer', 1, {
    upgrade(database: IDBPDatabase<ISchema>) {
      database.createObjectStore('workouts', { keyPath: 'id' }).createIndex('date', 'date')
      database.createObjectStore('photos', { keyPath: 'id' }).createIndex('workoutId', 'workoutId')
    }
  })
  return dbPromise
}

// newest first
export const getAll = async(): Promise<IWorkout[]> => {
  const workouts: IWorkout[] = await (await db()).getAllFromIndex('workouts', 'date')
  return workouts.reverse()
}

export const get = async(id: string): Promise<IWorkout|undefined> => {
  return await (await db()).get('workouts', id)
}

export const getPhotos = async(workoutId: string): Promise<IPhoto[]> => {
  return await (await db()).getAllFromIndex('photos', 'workoutId', workoutId)
}

// workout and its photos in one transaction
export const save = async(workout: IWorkout, photos: IPhoto[] = []): Promise<void> => {
  const tx = (await db()).transaction(['workouts', 'photos'], 'readwrite')
  await Promise.all([
    tx.objectStore('workouts').put(workout),
    ...photos.map((photo: IPhoto) => tx.objectStore('photos').put(photo)),
    tx.done
  ])
}

export const remove = async(id: string): Promise<void> => {
  const tx = (await db()).transaction(['workouts', 'photos'], 'readwrite')
  const photoKeys: string[] = await tx.objectStore('photos').index('workoutId').getAllKeys(id)
  await Promise.all([
    tx.objectStore('workouts').delete(id),
    ...photoKeys.map((key: string) => tx.objectStore('photos').delete(key)),
    tx.done
  ])
}
