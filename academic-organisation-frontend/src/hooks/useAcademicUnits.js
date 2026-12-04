import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";

export default function useAcademicUnits() {
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const records = await api.list("academic-units");
      setUnits(records);
      return records;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.list("academic-units").then((records) => {
      if (active) setUnits(records);
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const createUnit = useCallback(async (record) => {
    const created = await api.create("academic-units", record);
    setUnits((current) => [...current, created]);
    return created;
  }, []);

  const updateUnit = useCallback(async (id, record) => {
    const updated = await api.update("academic-units", id, record);
    setUnits((current) => current.map((unit) => unit.id === id ? updated : unit));
    return updated;
  }, []);

  const deleteUnit = useCallback(async (id) => {
    await api.remove("academic-units", id);
    setUnits((current) => current.filter((unit) => unit.id !== id));
  }, []);

  return { units, setUnits, loading, error, reload, createUnit, updateUnit, deleteUnit };
}