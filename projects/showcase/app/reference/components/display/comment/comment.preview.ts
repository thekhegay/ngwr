import { Component } from '@angular/core';

import { WrAvatar } from 'ngwr/avatar';
import { WrButton } from 'ngwr/button';
import { WrComment } from 'ngwr/comment';

@Component({
  selector: 'ngwr-comment-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrAvatar, WrButton, WrComment],
  template: `
    <wr-comment author="Ann Lee" time="2 hours ago" datetime="2026-11-05T07:40:00Z">
      <wr-avatar shape="circle" size="2.5rem" alt="">AL</wr-avatar>
      Looks good. Does the empty state fall back to the placeholder?
      <div wrCommentActions>
        <button wr-btn type="button" size="sm" ghost>Reply</button>
      </div>
      <wr-comment author="Bob Ray" time="an hour ago" datetime="2026-11-05T08:40:00Z">
        <wr-avatar shape="circle" size="2rem" alt="">BR</wr-avatar>
        It does, same as the input.
      </wr-comment>
    </wr-comment>
  `,
})
export default class CommentPreview {}
