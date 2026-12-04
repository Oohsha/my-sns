export interface User {
  id: string;
  nickname: string;
  profileImageUrl?: string | null;
}

export interface Post {
  id: string;
  content: string;
  createdAt: string;
  imageUrl: string | null;
  authorId: string;
  author: User;
}

export interface Comment {
  id: string;
  content: string;
  createdAt: string;
  author: User;
}

export interface Profile extends User {
  bio: string | null;
  isFollowing: boolean;
  _count: { followers: number; following: number };
  posts: Pick<Post, 'id' | 'content' | 'imageUrl'>[];
}
