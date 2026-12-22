"use client";
import React, {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { api } from "@/trpc/react";

interface Organization {
  id: string;
  name: string;
}

interface OrganizationContextValue {
  organization: Organization | null;
  loading: boolean;
}

const OrganizationContext = createContext<OrganizationContextValue | undefined>(
  undefined,
);

interface OrganizationProviderProps {
  children: ReactNode;
}

export const OrganizationProvider = ({
  children,
}: OrganizationProviderProps) => {
  const { data, isLoading } =
    api.organization.getOwnedOrganization.useQuery(undefined);

  const organization = useMemo<Organization | null>(
    () => (data ? { id: data.id, name: data.name } : null),
    [data],
  );

  return React.createElement(
    OrganizationContext.Provider,
    { value: { organization, loading: isLoading } },
    children,
  );
};

export const useOrganization = (): OrganizationContextValue => {
  const context = useContext(OrganizationContext);
  if (context === undefined) {
    throw new Error(
      "useOrganization must be used within an OrganizationProvider",
    );
  }
  return context;
};
