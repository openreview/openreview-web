/* globals $, _: false */

// Global helper functions (main.js)
window.serializeUrlParams = function (obj) {
  return decodeURIComponent($.param(_.omitBy(obj, _.isNil)))
}

window.parseUrlParams = function (urlStr) {
  if (typeof urlStr !== 'string') {
    return {}
  }

  urlStr = urlStr.trim().replace(/^\?/, '')
  if (!urlStr) {
    return {}
  }

  return urlStr
    .trim()
    .split('&')
    .reduce(function (ret, param) {
      var parts = param.replace(/\+/g, ' ').split('=')
      ret[parts[0]] = parts[1] === undefined ? null : decodeURIComponent(parts[1])
      return ret
    }, {})
}

// Guest scraping challenge gate: legacy $.ajax requests bypass the api-client
// checkStatus handler (lib/api-client.js), and some use handleErrors:false so
// they never reach jqErrorCallback either. Catch the gate's 403 centrally here
// and send the guest to the Turnstile challenge page, returning them to the
// current page once cleared. Mirrors the client-side redirect in api-client.js.
var getChallengeRedirect = require('./getChallengeRedirect')
var challengeRedirecting = false
$(document).ajaxError(function (event, jqXhr) {
  if (challengeRedirecting) return
  var redirectUrl = getChallengeRedirect(jqXhr, location.pathname + location.search)
  if (redirectUrl) {
    challengeRedirecting = true
    location.href = redirectUrl
  }
})

// Dropdowns
$(document).on('click', function (event) {
  if (!$(event.target).closest('.dropdown').length) {
    $('.dropdown .dropdown_content').hide()
  }
})

$('#content').on('focusout', '.dropdown_content', (e) => {
  if (
    e.target.nextSibling === null &&
    !$(e.relatedTarget?.parentElement).hasClass('dropdown_content')
  ) {
    $('.dropdown .dropdown_content').hide()
  }
})

// Show/hide details link
$('#content').on('show.bs.collapse', function (e) {
  var $div = $(e.target)
  var $a
  if ($div.hasClass('note-tags-overflow')) {
    $a = $div.next().children('a').eq(0)
    $a.text('Hide tags')
  } else if ($div.attr('id') === 'child-groups-overflow') {
    $a = $div.parent().next().children('a').eq(0)
    $a.text('Hide child groups')
  } else if ($div.attr('id') === 'related-invitations-overflow') {
    $a = $div.parent().next().children('a').eq(0)
    $a.text('Hide related invitations')
  } else if ($div.attr('id') === 'signed-notes-overflow') {
    $a = $div.parent().next().children('a').eq(0)
    $a.text('Hide signed notes')
  } else {
    $a = $div.prev()
    if ($a.hasClass('note-contents-toggle')) {
      $a.text('Hide details')
    }
  }
})

$('#content').on('hide.bs.collapse', function (e) {
  var $div = $(e.target)
  var $a
  if ($div.hasClass('note-tags-overflow')) {
    $a = $div.next().children('a').eq(0)
    $a.text('Show ' + $div.find('.tag-widget').length + ' more...')
  } else if ($div.attr('id') === 'child-groups-overflow') {
    $a = $div.parent().next().children('a').eq(0)
    $a.text('Show all child groups...')
  } else if ($div.attr('id') === 'related-invitations-overflow') {
    $a = $div.parent().next().children('a').eq(0)
    $a.text('Show all related invitations...')
  } else if ($div.attr('id') === 'signed-notes-overflow') {
    $a = $div.parent().next().children('a').eq(0)
    $a.text('Show all signed notes...')
  } else {
    $a = $div.prev()
    if ($a.hasClass('note-contents-toggle')) {
      $a.text('Show details')
    }
  }
})
