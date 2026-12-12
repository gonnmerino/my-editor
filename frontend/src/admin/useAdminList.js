import {useEffect, useState} from "react";
import {apiFetch} from "../utils/client.js";

const DELAY_MS = 250

export function useAdminList(path, query, version = 0) {
  const [data, setData] = useState(null)
  const key = new URLSearchParams(query).toString()

  useEffect(() => {
    let current = true
    const timer = setTimeout(async () => {
      const res = await apiFetch(`${path}?${key}`)
      if (current && res.ok) setData(await res.json())
    }, DELAY_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [path, key, version])

  return data
}
