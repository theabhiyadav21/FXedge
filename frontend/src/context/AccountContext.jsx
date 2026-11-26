import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../lib/api";
import { useAuth } from "./AuthContext";

const AccountContext = createContext(null);
const STORAGE_KEY = "fxedge_account";

export function AccountProvider({ children }) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : null;
  });
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setAccounts([]);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get("/accounts");
      setAccounts(data);
      if (data.length) {
        const exists = data.some((account) => account.id === selectedId);
        if (!exists) {
          setSelectedId(data[0].id);
          localStorage.setItem(STORAGE_KEY, String(data[0].id));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user, selectedId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selectAccount = (id) => {
    setSelectedId(id);
    localStorage.setItem(STORAGE_KEY, String(id));
  };

  const account = useMemo(
    () => accounts.find((item) => item.id === selectedId) || accounts[0] || null,
    [accounts, selectedId]
  );

  const totalBalance = useMemo(
    () => accounts.reduce((sum, item) => sum + Number(item.balance || 0), 0),
    [accounts]
  );

  return (
    <AccountContext.Provider
      value={{ accounts, account, selectedId: account?.id || null, selectAccount, refresh, loading, totalBalance }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccounts() {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccounts must be used inside AccountProvider");
  return context;
}
