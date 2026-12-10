import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BlogPostListComponent } from './blog-post-list.component';

@Component({
  selector: 'app-blog-index',
  imports: [RouterLink, BlogPostListComponent],
  templateUrl: './blog-index.component.html',
  styleUrl: './blog-index.component.css',
})
export class BlogIndexComponent {}
