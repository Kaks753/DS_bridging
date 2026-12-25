content = open('scripts/site_assets/app.js', encoding='utf-8').read()

old_toc = """  /* ---------------------------------------------------------------
     In-page table of contents (lesson pages)
  --------------------------------------------------------------- */
  var toc = document.getElementById('lesson-toc');
  if (toc) {
    var heads = document.querySelectorAll('.lesson-body h2');
    if (heads.length >= 3) {
      var tocHtml = '<div class=\"toc-title\">On this page</div><ul>';
      heads.forEach(function (h, i) {
        if (!h.id) h.id = 'sec-' + i;
        tocHtml += '<li><a href=\"#' + h.id + '\">' + h.textContent + '</a></li>';
      });
      toc.innerHTML = tocHtml + '</ul>';
    }
  }

"""

if old_toc in content:
    content = content.replace(old_toc, '')
    open('scripts/site_assets/app.js', 'w', encoding='utf-8').write(content)
    print('Old TOC removed')
else:
    print('Old TOC not found')
    # Try with different quote styles
    print('Checking for sec-:', content.count("'sec-'"))
