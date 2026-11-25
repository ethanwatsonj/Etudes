export interface DiaryFrontmatter {
  id: string
  date: string
  title: string
  tags: string[]
  mood: string | null
  createdAt: string
  updatedAt: string
}

export interface DiaryEntry {
  path: string
  date: string
  frontmatter: DiaryFrontmatter
  body: string
}

export interface DiaryListItem {
  date: string
  title: string
  path: string
  tags: string[]
}
