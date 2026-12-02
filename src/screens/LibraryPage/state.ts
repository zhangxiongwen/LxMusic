let current: string | null = null

export const noteLibraryPage = (id: string | null) => {
  current = id
}

export const currentLibraryPage = () => current
